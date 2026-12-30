---
title: Start on the laptop you have, and break it on purpose
summary: Decide what fits in 8, 16 or 32 GB, build a multi-node cluster for nothing, and run four failures against it.
level: operate
minutes: 9
verified: 2026-12-31
applies: kind 0.33, Kubernetes 1.37, k3d 5.9
terms: [tier 0, home lab, kind, k3d, rundev, inotify]
models: [numbers-before-opinions]
check:
  - q: Your laptop has 8 GB and swaps badly with a five node kind cluster. What do you change first?
    options: ["Buy a mini PC this week", "Run fewer nodes, and add more only for the exercise that needs them", "Remove all memory requests from your pods", "Move the cluster to a USB disk"]
    answer: 1
    why: Every node costs memory before your app runs. Most exercises need one or two nodes. Buying hardware to run idle nodes solves the wrong problem.
  - q: You run three control plane containers in kind and stop two of them. What should you expect?
    options: ["The third becomes leader and carries on", "Writes fail, because etcd has lost its majority", "Pods on workers are deleted at once", "Nothing changes until you restart Docker"]
    answer: 1
    why: Two of three members must agree on a write. One survivor cannot, so changes stop. Containers already running on workers keep running.
sources:
  - title: "kind: Configuration"
    url: https://kind.sigs.k8s.io/docs/user/configuration/
    note: Node roles in a cluster config
  - title: "kind: Known issues"
    url: https://kind.sigs.k8s.io/docs/user/known-issues/
    note: The inotify limits behind "too many open files"
  - title: "K3s: Requirements"
    url: https://docs.k3s.io/installation/requirements
    note: Minimum CPU and memory for a server and an agent
  - title: "kind releases"
    url: https://github.com/kubernetes-sigs/kind/releases
    note: Version 0.33 defaults to Kubernetes 1.37
---
The most useful home lab is the one you already own. Before you spend a rupee, a laptop can teach scheduling, probes, disruption budgets, GitOps and how a quorum dies. It costs nothing and you can delete it.

This is tier 0 of the [tiers in this part](/learn/home-lab/choose-a-tier). Stay here until an exercise will not fit.

```predict
q: You have a 16 GB laptop. What usually limits how many Kubernetes nodes you can usefully run on it?
options: ["Network bandwidth between containers", "Disk space for images", "Memory, because every node runs its own system processes", "The number of CPU sockets"]
answer: 2
why: Each node runs a kubelet and a container runtime, and each control plane adds an API server and etcd. That memory is spent before your first pod starts.
```

## What fits

These are working estimates, not measurements. For scale, K3s asks for at least 2 cores and 2 GB for a server and 512 MB for an agent.

| Laptop | Runs comfortably | Leave out |
|---|---|---|
| 8 GB | k3d with one server and two agents, a few small apps | Three control planes, a full monitoring stack |
| 16 GB | kind with three control planes and two workers, a GitOps tool, a slim Prometheus | A second cluster of that size |
| 32 GB or more | Two clusters for failover drills, or three to five real virtual machines | Honest performance testing |

Cap the memory of the Docker virtual machine so that the laptop never swaps. A swapping lab produces failures that teach you about swap.

## The cluster

[Your laptop cluster teaches the API](/learn/clusters/local-clusters) compares kind, k3d and Minikube. Here is the five node version to keep in a repository, as `lab.yaml`:

```yaml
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
kind create cluster --name lab --config lab.yaml
kubectl get nodes
```

If pods fail with "too many open files" on Linux, the host has run out of inotify resources. Raise the limits:

```bash
sudo sysctl fs.inotify.max_user_watches=524288
sudo sysctl fs.inotify.max_user_instances=512
```

On Apple silicon the nodes are arm64. An image built only for amd64 may fail or run slowly under emulation, which is a good reason to learn multi-architecture builds early.

## Four things to break

Write your prediction before each one.

1. **Kill a worker.** `docker stop lab-worker`, then watch `kubectl get pods -o wide -w`. Replacements take [about six minutes](/learn/kubernetes/when-a-node-dies) by default.
2. **Lose quorum.** `docker stop lab-control-plane2`, and the API still answers. Stop `lab-control-plane3` too and it does not. See [three or five](/learn/clusters/three-or-five) and the [quorum lab](/labs/quorum).
3. **Freeze a node.** `docker pause lab-worker2` looks to the cluster like a cut network cable. `docker unpause` brings it back with its old pods still running.
4. **Block a drain.** Add a disruption budget with no slack, then run `kubectl drain lab-worker --ignore-daemonsets --delete-emptydir-data`.

The course also ships a practice tool in `companion/`, called `rundev`. It creates its own kind cluster, breaks something and checks your repair without touching your other clusters. It needs Docker with about 4 GB, `kind`, `kubectl` and Go 1.25 or newer.

```bash
git clone https://github.com/twilighty-abhi/running-Dev.git
cd running-Dev/companion && go build -o rundev .
./rundev up
./rundev start no-answer
./rundev check
./rundev down
```

```size
small: "Budget: nothing, 8 GB. k3d or a two node kind cluster, one exercise at a time, deleted afterwards."
medium: "Budget: nothing, 16 GB. The five node file above, with Flux or Argo CD reading from your Git repository."
large: "Budget: nothing, 32 GB or more. Two clusters and a few virtual machines. You may not need to buy anything this year."
```

Small, medium and large here mean your budget or need, not the number of users.

## Where the laptop hits its limits

Three control planes on a laptop are not highly available. They share one kernel, one disk and one power cable. You cannot practise a real load balancer on your network, slow disks under etcd, node operating system upgrades or firmware.

The common mistakes are keeping a cluster alive for months by hand, never setting requests and limits, and using the `latest` tag with images you load into kind. The first turns the lab into a pet. Delete it every week and rebuild from Git.

## When to skip it

If you already run a multi-node cluster at work where you may break things safely, use that. And if your aim is Linux itself, a container cluster hides the boot process, the disks and systemd. Use a virtual machine or [an old computer](/learn/home-lab/an-old-machine).
