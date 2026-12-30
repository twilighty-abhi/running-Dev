---
title: One Deployment passes through seven actors before a packet arrives
summary: Name each actor between a manifest and a served request, what it writes, and how it fails.
level: operate
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.37 and 1.38
terms: [ReplicaSet, kubelet, EndpointSlice, CNI, kube-proxy]
models: [follow-one-request]
check:
  - q: Pods are Running and Ready, but the Service has no endpoints. Which is the most likely cause?
    options: ["The scheduler is not running", "The selector does not match the labels", "The image is too large to pull", "etcd has lost its leader"]
    answer: 1
    why: Ready pods and an empty EndpointSlice usually mean nothing ties them together. The Service finds pods by label. Ready pods already show that scheduling and image pulls worked.
  - q: A pod has been ContainerCreating for five minutes. Which component has already finished its job?
    options: ["The scheduler", "The network plugin", "The volume driver", "The EndpointSlice controller"]
    answer: 0
    why: A node has been chosen, or the pod would be Pending. Network setup, volume mounts and image pulls all happen during ContainerCreating, so any of them may be what is stuck.
  - q: Which component writes the node name onto a new pod?
    options: ["The kubelet", "The Deployment controller", "The scheduler", "The API server"]
    answer: 2
    why: The scheduler picks a node and records the binding. The kubelet on that node then notices a pod that belongs to it.
sources:
  - title: "Kubernetes documentation: Components"
    url: https://kubernetes.io/docs/concepts/overview/components/
    note: The role of each component
  - title: "Kubernetes documentation: Virtual IPs and service proxies"
    url: https://kubernetes.io/docs/reference/networking/virtual-ips/
    note: How a Service address reaches a pod
  - title: "Kubernetes documentation: Pod lifecycle"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
    note: Readiness and its effect on EndpointSlices
---
Between your manifest and the first served request there are at least seven separate programs, none of which waits for the others. When a release stalls, one of them has not done its part. Knowing the order turns a vague "it is not working" into one place to look.

```predict
q: A Deployment of three pods has just been applied. Which of these happens first?
options: ["The nodes start pulling the image", "Three Pod objects appear", "A ReplicaSet object appears", "The Service gets three endpoints"]
answer: 2
why: The Deployment controller creates a ReplicaSet. Only then does the ReplicaSet controller create pods, and only pods can be scheduled, pulled and listed as endpoints.
```

## The chain

Take a Deployment and a Service for a small web app, three replicas, applied to a cluster with two worker nodes.

1. **API server.** Checks who you are and what you may do, runs admission, validates, stores the Deployment in etcd. Your command returns here.
2. **Deployment controller.** Sees a Deployment with no matching ReplicaSet and creates one, named with a hash of the pod template.
3. **ReplicaSet controller.** Creates three Pod objects. Each goes through admission again, so this is where quota and webhooks bite.
4. **Scheduler.** Picks a node for each pod and records it.
5. **Kubelet.** On each chosen node, asks the container runtime for a sandbox. The network plugin gives it an address. Volumes are mounted, images pulled, containers started, probes run.
6. **EndpointSlice controller.** When a pod is ready, adds its address to the slice for the Service.
7. **kube-proxy,** or the network plugin that replaces it, on every node, not only the three: programs rules that send the Service address to those pod addresses.

Here is the chain in the cluster's own events, newest last, trimmed:

```text
ScalingReplicaSet  deployment/web  Scaled up replica set web-6c9c88655c from 0 to 3
SuccessfulCreate   replicaset/...  Created pod: web-6c9c88655c-jsbjd
Scheduled          pod/...         Successfully assigned ... to rd-writer-k8s-worker2
Pulling            pod/...         Pulling image "nginx:1.29-alpine"
Created, Started   pod/...         Container created, Container started
```

## What a Service really is

The Service address belongs to no network card. In the default proxy mode on Linux, each node holds packet rules. These are two real ones from a node with two of the backends shown:

```text
-A KUBE-SVC-ABRZ... -m statistic --mode random --probability 0.5 -j KUBE-SEP-XZ4F...
-A KUBE-SEP-XZ4F... -p tcp -j DNAT --to-destination 10.244.1.2:80
```

A connection to the Service picks one backend and has its destination rewritten. The choice is made once per connection, a fact that matters a lot for [long-lived connections](/learn/kubernetes/services-and-kube-proxy).

## Work backwards when it fails

| Symptom | Stuck after step | First command |
|---|---|---|
| Deployment, no pods | 1 to 3 | `kubectl describe rs` |
| `Pending` | 3 | `kubectl describe pod` |
| `ContainerCreating` or `ImagePullBackOff` | 4 | `kubectl describe pod` |
| `CrashLoopBackOff` | 5 | `kubectl logs --previous` |
| Running, `0/1` ready | 5 | `kubectl describe pod`, probe events |
| Ready, Service empty | 6 | `kubectl get endpointslices` |
| Endpoints present, still failing | 7 | test from a pod, then check network policy |

The order also explains timing. A fast release is one where the image is small or already on the node, the app starts quickly and the readiness probe is frequent. The control plane steps are usually a small part.

```size
small: Learn the table above. With one service and three pods it covers nearly every failed deploy you will have.
medium: Put time from apply to all pods ready on a dashboard. When it grows, split it into scheduling, pulling and starting before you tune anything.
large: Every step has its own queue. Watch scheduler pending pods, controller work queue depth and EndpointSlice update latency, because at this size the control plane can become the slow part.
```

## Where it still bites

Steps 6 and 7 are eventually consistent. A pod can be ready before every node has its rule, and a deleted pod can keep receiving connections for a moment. That gap is the source of errors during [rollouts](/learn/kubernetes/zero-downtime-rollouts).

A load balancer outside the cluster is an eighth actor, with its own health checks and its own delay. Kubernetes reports success without waiting for it unless you add a readiness gate that your load balancer controller supports.

## When to ignore it

Platforms that run containers without giving you nodes hide steps 4, 5 and 7. There is little point memorising what you cannot inspect. Keep the first three and the readiness step, since your manifest still controls those.
