---
title: Your laptop cluster teaches the API, not availability
summary: Choose kind, k3d or Minikube for a job, rehearse failures on it, and know which lessons it cannot give.
level: operate
minutes: 9
verified: 2026-12-31
applies: kind 0.33, Kubernetes 1.37
terms: [kind, k3d, Minikube, local cluster, rundev]
models: [make-it-visible]
check:
  - q: A kind cluster has three control plane containers. You stop one and the API still answers. What have you shown?
    options: ["The design survives a dead server", "etcd keeps quorum with two of three members", "The load balancer is production ready", "A zone outage would be harmless"]
    answer: 1
    why: You have seen the protocol work. All three share one disk, one kernel and one power cable, so nothing about real failure domains was tested.
  - q: Your image builds locally, but the pod in kind reports that it cannot pull it. The tag is latest. What is the fix?
    options: ["Restart the Docker daemon", "Add a second worker node", "Load a uniquely tagged image with kind load", "Give the pod more memory"]
    answer: 2
    why: kind nodes have their own image store. Load the image into them, and avoid latest, which makes Kubernetes try to pull from a registry.
  - q: A drain works in your one-node test but hangs in production. What did the test most likely miss?
    options: ["Pods had nowhere else to run and no budget to respect", "The kubectl version differed from the server version", "The container runtime logs were never collected", "The test cluster had a much smaller etcd database"]
    answer: 0
    why: Drain behaviour depends on where replacements can run and what the budget allows. A test without both exercises neither.
sources:
  - title: "kind: Quick start"
    url: https://kind.sigs.k8s.io/docs/user/quick-start/
    note: Creating clusters, several control planes, loading images
  - title: "Minikube: Multi-control plane HA clusters"
    url: https://minikube.sigs.k8s.io/docs/tutorials/multi_control_plane_ha_clusters/
    note: The --ha flag, stacked etcd and kube-vip in ARP mode
  - title: "k3d: Creating multi-server clusters"
    url: https://k3d.io/stable/usage/multiserver/
    note: Three servers with embedded etcd, and the restart caveat
---
A cluster on a laptop is the cheapest place to make a mistake that would be expensive anywhere else. Delete a namespace, break DNS, drain the wrong node. It takes two minutes to start again.

What it cannot do is tell you whether your production design survives a failure. Every "node" is a container or a virtual machine on one computer.

```predict
q: You create a cluster with one control plane and one worker, run one replica with a budget of minAvailable 1, then scale to two replicas and drain the worker. What happens?
options: ["The drain succeeds, because there are two replicas", "The drain stays blocked, because the second replica cannot start anywhere", "The control plane takes both pods", "The budget is ignored on test clusters"]
answer: 1
why: The control plane is tainted against ordinary pods and the worker is cordoned, so the new replica stays Pending. A replica that is not running does not count towards the budget.
```

## Three tools, three jobs

**kind** runs each node as a container and builds it with kubeadm. It starts fast, behaves like upstream Kubernetes and is the usual choice in CI.

```yaml title="ha.yaml"
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: control-plane
- role: control-plane
- role: worker
- role: worker
```

```bash
kind create cluster --name ha --config ha.yaml
kind load docker-image tiffin-web:dev --name ha
kind delete cluster --name ha
```

**k3d** runs K3s in Docker. It is light, and three servers give you embedded etcd:

```bash
k3d cluster create multiserver --servers 3 --agents 2
```

Its documentation warns that restarting such a cluster may fail because container addresses change.

**Minikube** can use virtual machines or containers and has add-ons you switch on by name. One flag builds three control planes with stacked etcd and kube-vip holding a virtual address:

```bash
minikube start --ha --driver=docker --container-runtime=containerd --profile ha-demo
minikube node list -p ha-demo
```

Every node takes real memory. If your laptop struggles, run three control planes only for the exercise that needs them.

## Practise something that breaks

The course repository has a small tool in `companion/`, called `rundev`, that creates a kind cluster, breaks something in it and checks your repair. It keeps its own kubeconfig and never touches your other clusters. It needs Docker with about 4 GB, `kind`, `kubectl` and Go 1.25 or newer.

```bash
git clone https://github.com/twilighty-abhi/running-Dev.git
cd running-Dev/companion && go build -o rundev .
./rundev up
./rundev list
./rundev start no-answer
./rundev check
./rundev down
```

On your own cluster, try these: stop one control plane container with `docker stop` and watch the API, stop a second and watch writes fail, then start them again. Block a drain with a disruption budget and work out why.

## What it cannot teach

| You cannot learn | Because |
|---|---|
| Disk latency and its effect on elections | All members share one disk |
| Zones and network partitions as they really happen | There is one machine |
| Cloud load balancers, volumes and IAM | They do not exist locally |
| Node images, kernels and operating system upgrades | Containers share your kernel |
| Scale | Problems that grow with node count need nodes |

For those, use a short-lived cluster in your real environment and delete it the same day.

```size
small: kind or Minikube with one node. Add workers only when you are testing scheduling or drains.
medium: kind in CI to check manifests against the version you run, plus a shared test cluster that resembles production.
large: Local clusters for authoring controllers and policy. Upgrade and load tests need real clusters with real node counts, because laptop results do not transfer.
```

## When to ignore this

If your platform team gives every developer a namespace in a real cluster, you may not need a local one. You will test against real DNS, ingress and policy, at the price of sharing and of needing the network.
