---
title: A Service balances connections, not requests
summary: Know what turns a Service address into a pod, pick a proxy mode, and stop one pod taking all the gRPC traffic.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38, Linux nodes
terms: [Service, ClusterIP, kube-proxy, iptables, nftables, IPVS, eBPF, headless, gRPC]
models: [follow-one-request, chestertons-fence]
check:
  - q: A gRPC client keeps one connection to a ClusterIP Service with five pods. You scale to ten. What happens to the traffic?
    options: ["It spreads over ten at once", "It stays on the one pod it was on", "It halves on the old pod", "It is refused until reconnect"]
    answer: 1
    why: The pod was chosen when the connection opened. Every later request travels down it. New pods get only new connections.
  - q: Your cluster runs kube-proxy in IPVS mode. What should you plan?
    options: ["Nothing, it is the new default", "A move to nftables before IPVS is removed", "A move to userspace mode", "Removing all Services first"]
    answer: 1
    why: IPVS mode is deprecated, and its maintainers plan to remove it in 1.40. nftables is the recommended replacement.
  - q: You set externalTrafficPolicy to Local on a load balanced Service. What do you gain and risk?
    options: ["Client address kept, but uneven spread", "Even spread, but client address lost", "Faster DNS, but no health checks", "Encryption, but an extra hop"]
    answer: 0
    why: Traffic goes only to pods on the node that received it, so no rewrite of the source is needed. A node with one pod gets as much as a node with four.
sources:
  - title: "Kubernetes blog: IPVS removal (November 2026)"
    url: https://kubernetes.io/blog/2026/11/16/ipvs-removal/
    note: SIG Network's plan to remove the mode in 1.40, and why
  - title: "Kubernetes documentation: Virtual IPs and service proxies"
    url: https://kubernetes.io/docs/reference/networking/virtual-ips/
    note: Proxy modes, the 1.38 default, IPVS removal timeline, nftables requirements and differences
  - title: "Kubernetes blog: NFTables mode for kube-proxy"
    url: https://kubernetes.io/blog/2025/02/28/nftables-kube-proxy/
    note: How iptables cost grows with Services and nftables does not
  - title: "gRPC blog: gRPC Load Balancing"
    url: https://grpc.io/blog/grpc-load-balancing/
    note: Multiplexing on one connection, proxy and client side balancing
  - title: "Cilium documentation: Kubernetes without kube-proxy"
    url: https://docs.cilium.io/en/stable/network/kubernetes/kubeproxy-free/
    note: Replacing kube-proxy with eBPF
---
A Service gives a set of pods one stable address. The address is not on any machine. Each node rewrites it to a pod's address when a connection starts, and then leaves that connection alone. That last part surprises people.

```predict
q: Three pods serve a gRPC API behind a Service. One client holds one connection and sends 900 requests. How many reach each pod?
options: ["300 each", "900 to one pod", "Roughly 450, 300 and 150", "It depends on pod CPU"]
answer: 1
why: One connection means one choice. HTTP/2 sends all the requests over it.
```

## From name to pod

Cluster DNS turns `web.tiffin.svc` into the Service's ClusterIP. The **EndpointSlice** objects list which pod addresses are ready, up to 100 to a slice by default. **kube-proxy** on each node watches both and writes kernel rules. A **headless** Service (`clusterIP: None`) skips the virtual address, and DNS returns the pod addresses themselves.

## Three modes and a replacement

| Mode | State in 1.38 | Note |
|---|---|---|
| iptables | the default | rules are checked in order, so cost grows with Services |
| nftables | recommended | one map lookup; kernel 5.13 or later |
| IPVS | deprecated | planned for removal in 1.40 (announced November 2026; older pages say 1.43) |

A future release will make nftables the default, so set `mode` explicitly and change it on your own schedule. It behaves differently in places: by default NodePorts listen only on the node's primary addresses, and localhost NodePorts need a feature gate. Read the migration notes first. Some network plugins, Cilium among them, replace kube-proxy with eBPF. That can be faster and richer, and your `iptables` debugging habits stop working.

## The long connection problem

HTTP/2 and gRPC keep a connection open and send many requests down it. So do database drivers and many connection pools. Scaling out then does nothing for existing clients. Your options:

1. **A proxy that understands requests** between client and pods, such as a gateway or a service mesh.
2. **Client side balancing** against a headless Service: the client learns every address and spreads requests itself.
3. **A maximum connection age** on the server, so clients reconnect from time to time. It is the cheapest, and only evens things out slowly.

## Where traffic lands

By default a connection may go to a pod on any node. `externalTrafficPolicy: Local` keeps outside traffic on the node that received it, which preserves the client's address and saves a hop, at the price of an uneven spread. `trafficDistribution` states a preference for nearby endpoints, useful when traffic between zones shows on the bill.

```size
small: A ClusterIP Service and nothing to tune. If two replicas show lopsided load, check for keep-alive connections before anything else.
medium: Decide how internal gRPC is balanced and write it down. Watch per pod request rate, not only the total.
large: Move to nftables or an eBPF data plane on a tested schedule, watch how long rules take to update, and keep traffic in zone only where every zone has enough pods to take it.
```

## Where it still bites

Established connections are tracked in a kernel table of finite size. When it fills, new connections are dropped with little in your application logs to say why; see [limits you forget](/learn/linux/limits-you-forget). Endpoint updates reach nodes at different moments, which is the root of the [rollout race](/learn/kubernetes/zero-downtime-rollouts). And a lookup for an outside name can multiply inside the cluster, see [DNS in containers](/learn/linux/dns-in-containers).

## When to ignore it

Short requests on fresh connections spread well on their own. If every pod's graph looks alike, the Service is doing its job and the mode under it is not your problem.
