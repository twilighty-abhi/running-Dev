---
title: Three API servers behind one node's IP are one API server
summary: Give the API a stable name and put a load balancer or virtual address behind it, before the first install.
level: design
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38, kube-vip 1.3
terms: [control plane endpoint, virtual IP, VIP, VRRP, keepalived, HAProxy, kube-vip, load balancer]
models: [follow-one-request, make-it-visible]
check:
  - q: A kubeadm cluster was initialised without a control plane endpoint. The team now wants three control plane nodes. What is the honest answer?
    options: ["Add a DNS record and join them", "kubeadm does not support that conversion, so plan a new cluster", "Restart the API server with a new flag", "Join them as workers and promote them"]
    answer: 1
    why: The kubeadm documentation says turning such a cluster into a highly available one is not supported. Setting a DNS name at init costs nothing.
  - q: Why is a TCP check on port 6443 a weak health check for an API server?
    options: ["The port is different after every restart", "It can be listening while unable to serve, say with no etcd", "TCP checks put heavy write load on etcd", "TCP checks cannot be used through a virtual IP"]
    answer: 1
    why: readyz fails when the server is initialising or cannot serve, such as while waiting for etcd. A listening socket says none of that.
  - q: kube-vip in ARP mode moves the virtual address to another node. Some clients stall for a while. Why?
    options: ["etcd pauses client traffic while it compacts", "They still map the address to the old network card for a while", "DNS has not yet propagated the new address", "The API certificate is regenerated during failover"]
    answer: 1
    why: ARP maps the address to a MAC. Until a gratuitous ARP or expiry updates it, packets go to the old machine.
sources:
  - title: "Kubernetes: Creating highly available clusters with kubeadm"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/
    note: A DNS-named TCP load balancer in front of the API servers
  - title: "Kubernetes: Creating a cluster with kubeadm"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/
    note: Adding HA later without a control plane endpoint is not supported
  - title: "kubeadm: High availability considerations"
    url: https://github.com/kubernetes/kubeadm/blob/main/docs/ha-considerations.md
    note: keepalived with HAProxy, kube-vip, and the super-admin.conf workaround
  - title: "kube-vip: Architecture"
    url: https://kube-vip.io/docs/about/architecture/
    note: ARP leader election, BGP mode and ARP cache behaviour
  - title: "Kubernetes: API health endpoints"
    url: https://kubernetes.io/docs/reference/using-api/health-checks/
    note: readyz and livez, and healthz deprecated
---
Every kubelet, controller and `kubectl` needs an address for the API. If that address belongs to one machine, the other two control plane nodes are spectators the day it dies: they are healthy, etcd has quorum, and nobody is talking to them.

So the address is a name, the name points at something that survives a machine, and you choose it before installing.

```predict
q: You point the API name at the first control plane node "for now" and join two more. That node dies. What do the workers do?
options: ["Fail over to another API server by themselves", "Keep trying the dead address until the name or address is moved", "Elect a new endpoint through etcd", "Restart their pods elsewhere"]
answer: 1
why: A kubeadm kubelet uses the one endpoint in its kubeconfig. Running containers carry on, but the node looks dead to the control plane until the name leads somewhere alive.
```

## Three ways to get an address

| Option | How it works | Needs |
|---|---|---|
| Cloud or hardware load balancer | TCP forwarding to all control plane nodes | Somebody already runs one |
| HAProxy with keepalived | HAProxy balances; keepalived moves a virtual IP between two hosts by VRRP | Same subnet for the hosts sharing the address |
| kube-vip | A pod on each control plane node holds the address | Same subnet in ARP mode, or routers that speak BGP |

If a cloud load balancer exists, take it. Use a DNS name for it, since cloud addresses change.

## HAProxy

Run it on two small hosts, or the pair is your new single point of failure. The part that matters:

```text
frontend kube_api
    bind *:6443
    mode tcp
    default_backend control_planes
backend control_planes
    mode tcp
    balance roundrobin
    option httpchk
    http-check connect ssl
    http-check send meth GET uri /readyz
    http-check expect status 200
    server cp1 10.0.0.11:6443 check verify none
    server cp2 10.0.0.12:6443 check verify none
    server cp3 10.0.0.13:6443 check verify none
```

TLS passes through to the API servers. Only the health check opens its own connection. If HAProxy shares the control plane hosts, it cannot also use 6443: listen on 8443 and use that port in the endpoint. keepalived then holds the address and should drop it when its local check fails.

## kube-vip

As a static pod it starts with the kubelet, so the address exists during `kubeadm init`. In ARP mode the nodes elect one holder through a Kubernetes lease, and that node takes all API traffic. Since Kubernetes 1.29 the first `kubeadm init` needs it to use `super-admin.conf` temporarily, shown in [building with kubeadm](/learn/clusters/kubeadm-ha).

Notice the circle: the thing that gives you the API elects itself through the API. It talks to the local API server, which needs etcd. With quorum lost, expect the address to be unreliable too, and keep a way to reach a node's own port 6443 directly. The certificate must list any name or address you use.

## K3s is more forgiving

K3s agents learn all server addresses after joining and balance between them locally. A fixed name is still what new nodes and people use. See [K3s from one node to three](/learn/clusters/k3s-from-one-node-to-ha).

## Test it

Stop one API server and watch from outside:

```bash
while true; do kubectl get --raw=/readyz --request-timeout=2s; echo " $(date +%T)"; sleep 1; done
```

Count the seconds of errors. Then shut down the whole node, which is a different test: an address holder that dies cannot say goodbye. Alert on the endpoint from outside the cluster, because monitoring inside it may be blind at that moment.

```size
small: A single node needs no balancer. Still give the API a DNS name, so that a replacement machine can take it over.
medium: The provider's load balancer, or kube-vip on your own hardware. Health check readyz if your balancer can.
large: A redundant load balancer pair or the provider's, with connection limits sized for every kubelet and controller reconnecting at once after a failure.
```

## Where it still bites

Long-lived connections stay where they are. After one API server restarts, clients pile onto the other two and may stay there. VRRP and ARP do not cross subnets, so a virtual address cannot span routed zones: use BGP or a real balancer there. Two keepalived hosts that cannot hear each other can both claim the address.

## When to ignore this

On managed Kubernetes the provider hands you the endpoint. Do learn whether it is public, who may reach it, and how you get in when your VPN is down.
