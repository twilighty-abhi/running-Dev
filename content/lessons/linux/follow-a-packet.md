---
title: A packet crosses a virtual cable, a rewrite and often a tunnel
summary: Trace a request from a pod's socket to another node and back, and know which command shows each hop and where it is dropped.
level: expert
minutes: 11
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [veth, bridge, netfilter, conntrack, DNAT, VXLAN, overlay network, MTU, kube-proxy, nftables]
models: [follow-one-request]
check:
  - q: A pod connects to a Service address. tcpdump on the destination pod shows a different destination IP than the client asked for. Why?
    options: ["DNS gave two answers", "The client's node rewrote the Service address to a pod address", "The packet was misrouted", "The destination pod has two interfaces"]
    answer: 1
    why: A Service address exists only as a rule on each node. DNAT replaces it with a real pod address before the packet leaves.
  - q: Small requests work over an overlay network, large responses hang. What do you suspect first?
    options: ["CPU throttling", "A path MTU smaller than the pod interface's MTU", "Too many DNS lookups", "An expired TLS certificate on the server"]
    answer: 1
    why: Encapsulation adds bytes. Full-sized packets no longer fit, while handshakes and small messages still pass.
  - q: Where do you look for the reverse translation of a connection that went through a Service?
    options: ["The connection tracking table on the node that did the DNAT", "The DNS server", "The destination pod's routing table", "The API server"]
    answer: 0
    why: conntrack on that node remembers the original and rewritten addresses, so replies can be turned back.
sources:
  - title: "veth(4)"
    url: https://man7.org/linux/man-pages/man4/veth.4.html
    note: Virtual Ethernet pairs between namespaces
  - title: "Kubernetes: Virtual IPs and service proxies"
    url: https://kubernetes.io/docs/reference/networking/virtual-ips/
    note: iptables and nftables modes, random backend choice, the current default
  - title: "Kubernetes: Scheduling the removal of the IPVS backend"
    url: https://kubernetes.io/blog/2026/11/16/ipvs-removal/
    note: IPVS deprecation and nftables as successor
  - title: "RFC 7348: VXLAN"
    url: https://www.rfc-editor.org/rfc/rfc7348
    note: Encapsulation of Ethernet frames in UDP, and the MTU consequence
  - title: "Cloudflare: Conntrack tales"
    url: https://blog.cloudflare.com/conntrack-tales-one-thousand-and-one-flows/
    note: Drops when the table is full
---
"The network is slow" covers at least six places a packet can wait or vanish. Each has a command that looks at it. Walking them in order beats guessing.

```predict
q: A pod calls a Service at 10.96.20.5. On which machine does an interface carry that address?
options: ["The control plane node", "One node chosen as the Service's owner", "Usually none"]
answer: 2
why: In the iptables and nftables modes the address is only a match in packet rules on every node. Nothing answers ping for it by owning it.
```

## Hop 1: the socket

The application connects. Inside the pod, `ss -tan` shows the state. `SYN-SENT` that stays means nothing answered. `ESTAB` with a growing `Send-Q` means the other side is not reading.

## Hop 2: the virtual cable

A pod has its own network namespace with one end of a **veth pair**, usually named `eth0`. Whatever enters one end comes out of the other, which sits in the node's namespace. On a Docker host:

```text
# in the container
eth0@if57   UP   172.18.0.3/16
default via 172.18.0.1 dev eth0

# on the host
56: veth0cdc944  master br-b1c4148acc5d state forwarding
57: veth9a31158  master br-b1c4148acc5d state forwarding
```

`@if57` is the index of the peer on the host, so you know which `veth` to capture on. Docker plugs the host ends into a bridge, a software switch. Cluster network plugins may use a bridge, route each veth directly or attach eBPF programs.

## Hop 3: the rewrite

The Service address is replaced with one ready pod's address, chosen at random by default. This is DNAT, done by netfilter rules that kube-proxy writes, or by an eBPF data plane. Connection tracking records the pair so that replies are changed back.

The default kube-proxy mode in 1.38 is still iptables, with a change to nftables announced. IPVS is deprecated, and its maintainers plan to remove it in 1.40.

```bash
conntrack -L -d 10.96.20.5       # original and rewritten addresses
nft list table ip kube-proxy     # nftables mode
iptables -t nat -L KUBE-SERVICES # iptables mode
```

Because the choice is made per connection, a client that keeps one long connection keeps one backend. New replicas then receive nothing from it.

## Hop 4: between nodes

With native routing, the network already knows how to reach pod addresses. With an **overlay**, the node wraps the packet in another one. VXLAN puts the whole Ethernet frame inside UDP, which adds about 50 bytes over IPv4.

A 1500 byte network therefore leaves about 1450 for the pod. If the pod interface claims more, small requests work and large ones hang.

```bash
ping -M do -s 1422 10.244.2.17   # 1422 + 28 header bytes = 1450
```

## Hop 5: the far side

The other node unwraps, routes to the veth and delivers to the listening socket. If the process accepts slowly, the queue fills and SYNs are dropped ([limits you forget](/learn/linux/limits-you-forget)).

## Watching it

`tcpdump` at two points tells you which side of a hop loses packets. This is a real handshake and request, trimmed:

```text
172.18.0.3.57922 > 172.18.0.2.8080: Flags [S]
172.18.0.2.8080 > 172.18.0.3.57922: Flags [S.]
172.18.0.3.57922 > 172.18.0.2.8080: Flags [.]
172.18.0.3.57922 > 172.18.0.2.8080: Flags [P.], length 74: HTTP: GET /
```

`S` is SYN, `S.` is SYN-ACK, `.` alone is ACK, `P` carries data. Repeated `S` with no answer means the loss is further along. Filter hard on a busy node, for example `tcpdump -ni any host 10.244.2.17 and port 8080 -c 200`.

The [story of one request leaving a pod](/stories/a-packet-leaves-a-pod) walks the same path step by step.

```size
small: One host and published ports. Know ss and curl -v, and you are done.
medium: Learn which network plugin and proxy mode you run, and keep a debug image with ss, tcpdump and conntrack ready.
large: Alert on conntrack usage, drops and retransmits per node, test MTU when you change networks, and get flow visibility from the data plane you chose.
```

## Where it goes wrong

The diagram changes with the data plane. With eBPF in place of kube-proxy, translation can happen at the socket or at the interface, and `iptables -L` shows nothing useful. Find out which tool is authoritative before an incident.

A capture on `any` shows the same packet more than once as it crosses interfaces. Those are not retransmissions.

## When to skip it

On a managed platform where you cannot reach the node, stop at what you can see from the pod and hand the provider a capture and timestamps.
