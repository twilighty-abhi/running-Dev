---
title: Ask two servers how busy they are and take the quieter one
summary: Choose a balancing method from how uneven your requests are, and drain servers so that removing one hurts nobody.
level: design
minutes: 10
verified: 2026-12-31
applies: Envoy 1.x, Kubernetes 1.x
terms: [load balancing, round robin, least request, power of two choices, subsetting, connection draining, lame duck]
models: [follow-one-request, queues-explode]
check:
  - q: One request in twenty takes ten times longer than the rest. Round robin spreads requests evenly by count. What is the result?
    options: ["Perfectly even load", "Some servers hold several slow requests while others are idle", "Slow requests get faster", "The balancer rejects the slow ones"]
    answer: 1
    why: Round robin counts requests and not work. A method that looks at requests in progress steers new ones away from a server stuck with slow work.
  - q: Why compare two random servers instead of always choosing the least loaded of all?
    options: ["It gives a more accurate picture of load", "It stops all balancers rushing to one server", "It removes the need for any health checks", "It keeps each session on the same server"]
    answer: 1
    why: Many balancers with slightly old information would all pick the same winner. Random pairs spread those choices while still avoiding the busy servers.
  - q: A gRPC service has four pods behind a plain Kubernetes Service. One pod takes nearly all the traffic. Why?
    options: ["kube-proxy has stopped updating its rules", "gRPC reuses a connection, which is what is balanced", "The four pods have different CPU limits", "DNS returns one address fewer than there are pods"]
    answer: 1
    why: All requests ride one HTTP/2 connection, which was assigned once. Balance requests with an L7 proxy or in the client, or recycle connections.
sources:
  - title: "Envoy: Supported load balancers"
    url: https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/load_balancers
    note: Least request with two choices, ring hash and Maglev
  - title: "Mitzenmacher, Richa and Sitaraman: The Power of Two Random Choices, a survey"
    url: https://www.eecs.harvard.edu/~michaelm/postscripts/handbook2001.pdf
    note: Why two random choices do far better than one
  - title: "Google SRE Book: Load Balancing in the Datacenter"
    url: https://sre.google/sre-book/load-balancing-datacenter/
    note: Lame duck state, drain intervals and subsetting
  - title: "Kubernetes blog: gRPC load balancing on Kubernetes without tears"
    url: https://kubernetes.io/blog/2018/11/07/grpc-load-balancing-on-kubernetes-without-tears/
    note: Why connection-level balancing fails for HTTP/2
  - title: "Kubernetes: Pod lifecycle"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
    note: Termination, grace period and preStop
---
Round robin is fair to requests and unfair to servers. If every request costs about the same, that does not matter. Once some cost fifty times more, one server collects several expensive ones and its neighbours sit idle.

The fix is small: look at how busy a server is before you send it work. You do not need to look at all of them.

```predict
q: Fifty balancers each send every request to the one server they believe is least busy. Their information is a few seconds old. What happens?
options: ["Load stays nicely even", "They all pile onto one, then all onto another", "The slowest server is avoided for good", "Some requests are dropped by the balancers"]
answer: 1
why: This is herding. A choice that is optimal for one balancer is harmful when fifty make it together.
```

## Two random choices

Pick two servers at random and send the request to the one with fewer in progress. Research summarised by Mitzenmacher and others showed that going from one random choice to two cuts the worst-case load sharply, and each extra choice after that adds much less. Envoy's least request balancer works this way by default, and its documentation notes it resists herding.

| Method | Use it when | Weak at |
| --- | --- | --- |
| Round robin | Requests cost about the same | Uneven work, mixed machine sizes |
| Least request, two choices | Almost any service | A server that fails fast looks idle |
| Consistent hashing (ring, Maglev) | You want the same key on the same server, for cache hits | Hot keys |

For the hashing kinds, removing one of N servers should move only about 1/N of keys. Envoy's Maglev is faster to build than a large ring and moves about twice as many keys when hosts leave.

## Long connections defeat balancing

A layer 4 balancer, including a plain Kubernetes Service, chooses when a connection opens. HTTP/2 and gRPC keep one connection open and put every request on it. Balance requests with a proxy that understands the protocol, balance in the client, or make connections expire after some minutes.

## Subsetting

If 1,000 clients each connect to 500 backends, that is 500,000 connections, most of them idle but still costing memory and health checks. Give each client a subset of 20 and you have 20,000. Google's book reports subsets of 20 to 100, and shows that choosing them at random spreads load badly. Its answer assigns them deterministically, so each backend gets about the same number of clients.

## Draining

Removing a server should be a sequence, not a switch:

1. Mark it as leaving, so no new requests arrive. Google calls this lame duck: still serving, asking clients to go elsewhere.
2. Let requests in progress finish, within a limit.
3. Close idle connections, then exit.

In Kubernetes, removing the pod from the Service and sending `SIGTERM` happen in parallel, so a pod that stops listening at once drops the requests still on their way:

```yaml
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: app
      lifecycle:
        preStop:
          exec: { command: ["sleep", "10"] }
```

The grace period, 30 seconds by default, includes the `preStop` time. [Zero-downtime rollouts](/learn/kubernetes/zero-downtime-rollouts) goes further.

```size
small: Round robin across two servers, with a health check and a drain delay. Do not tune anything.
medium: Least request with two choices, L7 balancing for gRPC, draining tested by deploying under load and counting errors.
large: Client-side balancing with deterministic subsets, load reports from backends as weights, and slow start for new instances.
```

## Where it still bites

New instances have no requests in progress, so least request floods them while caches are cold. Turn on slow start if your proxy has it. A broken server that returns errors instantly also looks idle, which is why you need [passive health checks](/learn/designing-for-failure/health-checks-that-kill). And session affinity undoes all of this: a server that leaves takes its sessions with it, so keep session state elsewhere.

## When to ignore this

With short requests of similar cost and a handful of servers, round robin is fine and easier to reason about. Change it when a graph of per-server load shows a spread you care about.
