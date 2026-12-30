---
title: Losing the control plane stops change, and then things rot
summary: Know what keeps serving, what quietly goes stale, and what to do and not do while the API is down.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.37 and 1.38
terms: [control plane outage, data plane, static stability, break glass, DNS cache]
models: [static-stability, undo-first]
check:
  - q: The API has been down for twenty minutes and the site still works. A colleague suggests rebooting the worker nodes to be safe. What is the risk?
    options: ["There is none, since the pods come straight back", "A rebooted node may be unable to rebuild its pods or routes", "Rebooting workers costs etcd its quorum", "Rebooting rotates the certificates early"]
    answer: 1
    why: Running containers and proxy rules are what keeps you up. Without the API, a restarted node or proxy cannot fetch fresh state, so do not restart healthy things.
  - q: Why can DNS make a control plane outage look harmless for a while and then suddenly serious?
    options: ["DNS servers restart themselves on a fixed timer", "Cached answers work until they expire, then callers need live data", "DNS stops answering whenever etcd compacts", "The cache grows until the node runs out of memory"]
    answer: 1
    why: The delay hides the dependency. In OpenAI's 2024 outage caching let a bad rollout continue before services started failing.
  - q: All nodes in every zone appear unreachable to the control plane when it comes back. Will the node controller evict everything?
    options: ["Yes, at the normal rate, zone by zone", "Yes, all at once, to recover sooner", "No, it assumes its own connectivity is the problem and holds", "Only the pods that have no disruption budget"]
    answer: 2
    why: When no node is healthy, the node controller performs no evictions. A partial return is different, and evictions may then start for the nodes still silent.
sources:
  - title: "Kubernetes documentation: Nodes"
    url: https://kubernetes.io/docs/concepts/architecture/nodes/
    note: Eviction rate limits and behaviour when every zone is unhealthy
  - title: "OpenAI: API, ChatGPT and Sora issue, 11 December 2024"
    url: https://status.openai.com/incidents/ctrsv3lwd797/write-up
    note: DNS dependency, cache delay and lock-out from the API
  - title: "Kubernetes: API Priority and Fairness"
    url: https://kubernetes.io/docs/concepts/cluster-administration/flow-control/
    note: Requests from system:masters are exempt from limits
  - title: "Kubernetes: Debugging nodes with crictl"
    url: https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/
    note: Inspecting containers on a node without the API
---
A dead control plane is often a quiet event. Containers run, packets flow, customers order lunch. The danger is what you believe next: that there is no hurry, or that restarting things will help.

[The API is the system](/learn/kubernetes/the-api-is-the-system) explains the loops that stop. This lesson is about the hours that follow.

```predict
q: The control plane is down. One of your eight web pods was failing its readiness check just before. Where does traffic go?
options: ["Away from it, since the node already knows it failed", "It may stay as last recorded, with nothing to update endpoints", "Nowhere, because Services stop without the API", "To the API server, which queues the requests"]
answer: 1
why: Each node keeps the rules it last received. A backend that fails afterwards is not removed, so some requests keep hitting it until the API returns.
```

## What holds and what rots

| Holds | Goes stale or stops |
|---|---|
| Running containers | New pods, including replacements for a dead node |
| kubelet restarting crashed containers | Removing failed backends from Services |
| Proxy and network rules on nodes | Rules on a node or proxy that restarts |
| Mounted volumes | Attaching a volume to another node |
| A running CoreDNS answering from what it has | A restarted CoreDNS, and records for anything new |
| Your load balancer | Autoscaling, deploys, certificate requests |

The right column grows with time. An hour into a quiet night, little has changed. An hour into the lunch peak, pods have died, nothing replaced them, and the autoscaler cannot add any. The [quorum incident](/incident/quorum-lost) lets you feel that.

Some of your own software may be on the wrong side. Anything that asks the API while serving a request, such as leader election, service discovery through the API, or a gateway reading objects on demand, fails with it. A service mesh may stop issuing certificates.

## First hour

1. Confirm that customers are affected or not. It sets how much risk a repair may take.
2. Freeze: no reboots, no node image updates, no restarts of healthy components. Turn off anything that repairs nodes automatically, or it will replace workers that only look dead.
3. Find the cause on a control plane node. Without the API you still have the machine:

```bash
sudo crictl ps -a | grep -E 'etcd|kube-apiserver'
sudo crictl logs CONTAINER_ID
journalctl -u kubelet --since "30 min ago"
ls /etc/kubernetes/manifests
df -h /var/lib/etcd
```

4. Count etcd members that can see each other. Without quorum, restarting API servers achieves nothing. Go to [etcd care](/learn/clusters/etcd-care).

## Locked out by load

Sometimes the control plane is up and drowning. In OpenAI's case a new telemetry agent on every node sent expensive requests, and engineers could not reach the API to remove it. They cut load three ways: fewer nodes, blocked network access to the API, and bigger API servers.

Keep a break-glass credential that works then. Requests from the `system:masters` group are exempt from API Priority and Fairness, and kubeadm's `super-admin.conf` is such a credential. It also bypasses authorisation, so store it offline and record every use. Exempt does not mean fast if the server has no CPU left.

## Rehearse it

On a practice kind cluster you can move the API server's file away and watch:

```bash
docker exec practice-control-plane mv /etc/kubernetes/manifests/kube-apiserver.yaml /root/
# observe what still answers, then:
docker exec practice-control-plane mv /root/kube-apiserver.yaml /etc/kubernetes/manifests/
```

```size
small: Know that the app keeps running and deploys do not. Write down how to reach the node and restore the last snapshot.
medium: External uptime checks for the site and, separately, for the API. A runbook that works without kubectl, stored outside the cluster.
large: Test each critical service with the API blocked for an hour. Remove runtime dependencies on it, or make them cache and fail soft. Keep spare capacity so that recovery does not need new nodes.
```

## Where it still bites

The return is its own risk. Controllers wake to a world that moved: nodes late to report, a queue of pending changes, a deploy pipeline retrying. Re-enable automation in steps, and watch the API server's load as every client reconnects.

## When to ignore this

If your cluster runs only batch jobs that can wait until morning, an outage is a delay. Fix it in daylight, carefully.
