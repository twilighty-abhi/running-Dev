---
title: You pay for what pods ask for, not what they use
summary: Find the gap between requests and use, pack nodes without losing headroom, and give each team its share.
level: operate
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38, Karpenter 1.x
terms: [requests, bin packing, consolidation, Karpenter, cluster idle, workload idle, OpenCost, VPA]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: Pods on a node request 90% of its CPU and use 15%. A new pod needs 20%. What happens?
    options: ["It is scheduled, the node is idle", "It does not fit on this node", "It is scheduled and throttled", "The scheduler shrinks the others"]
    answer: 1
    why: The scheduler places by requests, not use. Booked capacity is unavailable, however idle.
  - q: A node autoscaler does not remove half-empty nodes. What is a common cause?
    options: ["Too much traffic", "Some pods block eviction", "The images are large", "Logging is on"]
    answer: 1
    why: A node can only go if its pods can move. One blocking pod can keep a whole node.
  - q: A cluster is 30% idle and runs across three zones. What should you decide before packing tighter?
    options: ["Which dashboard to use", "How much headroom to keep", "Whether to remove limits", "The image registry"]
    answer: 1
    why: Some idle is deliberate headroom. Name what it covers, then remove the rest.
sources:
  - title: "Kubernetes documentation: resource bin packing"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/
    note: Scoring strategies that favour fuller nodes
  - title: "Karpenter: disruption and consolidation"
    url: https://karpenter.sh/docs/concepts/disruption/
    note: Consolidation policies, budgets and what blocks draining
  - title: "OpenCost specification"
    url: https://opencost.io/docs/specification/
    note: Workload, idle and overhead cost
  - title: "Kubernetes documentation: resize CPU and memory of containers"
    url: https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/
    note: In-place resize
---
The cloud bills nodes. The scheduler fills nodes with **requests**, the amounts pods book. A pod that books four cores and uses half of one costs you four cores, and no dashboard of CPU use will show why the cluster keeps growing.

```predict
q: A cluster has 100 vCPUs. Pods request 70 and use 20. How much of the spend is doing work?
options: ["70%", "About 20%", "90%", "100%"]
answer: 1
why: Only what is used does work. 30 vCPUs are unrequested and 50 are booked but idle, and they have different owners.
```

## Three kinds of idle

- **Workload idle:** requested, not used. The team that wrote the request owns it.
- **Cluster idle:** allocatable, not requested. Packing and node choice; the platform owns it.
- **Overhead:** system reservations, DaemonSets on every node, control plane, per-cluster add-ons.

OpenCost splits node cost this way, charging a workload for whichever is larger, request or use. Show each team its number before asking for change.

## Fix requests first

Run the Vertical Pod Autoscaler in recommend-only mode, or graph usage per container at p95 and p99 over two weeks. Set CPU requests near typical busy use, and memory near the peak with room, since [running out of memory kills](/learn/kubernetes/requests-limits-qos). Change a few services, watch, continue. Do not let a vertical and a horizontal autoscaler act on the same signal.

## Then pack

Smaller requests save nothing until nodes go away. Check it in the node count.

- Match node shape to the sum of requests. Spare memory on CPU-full nodes is stranded.
- Keep few, broad node pools. Every dedicated pool holds its own spare room.
- A `MostAllocated` scoring strategy makes the scheduler fill nodes instead of spreading.
- Karpenter picks node types for pending pods and removes or replaces nodes. Its default policy is `WhenEmptyOrUnderutilized`, with a budget of 10% of nodes at a time.

```yaml
# part of a Karpenter NodePool
disruption:
  consolidationPolicy: WhenEmptyOrUnderutilized
  consolidateAfter: 10m
  budgets:
    - nodes: "5%"
```

Consolidation moves pods. That is a restart for each one moved, so it needs working [disruption budgets and graceful shutdown](/learn/kubernetes/zero-downtime-rollouts). A budget that allows nothing, or a `karpenter.sh/do-not-disrupt` annotation, can keep a node for ever.

[The packing lab](/labs/packing) shows why the same pods need different node counts.

## Count your clusters

Each managed cluster is $73 a month of control plane on EKS, about $438 in extended support, before its own monitoring, ingress and agents. Twenty small clusters pay that twenty times. Isolation may be worth it; decide on purpose.

```size
small: You probably do not need Kubernetes. If you have it, set requests on everything and use two or three nodes of one type.
medium: Monthly request review, node autoscaling with a maximum, one general pool plus what is truly different.
large: Allocation by team, automated recommendations with canaries, consolidation with budgets, spot for tolerant work, a stated headroom target.
```

## Where it still bites

Tight CPU requests leave little to share when everyone is busy at once, and latency rises. A JVM does not give memory back just because you lowered a number. Daemons multiply with node count, so many small nodes carry more overhead.

## When to ignore this lesson

If the cluster is a handful of nodes, the saving from one fewer is real but small, and an afternoon of churn for it is a poor trade. Fix any request that is ten times wrong and stop.
