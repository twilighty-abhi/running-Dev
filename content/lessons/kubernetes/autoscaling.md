---
title: An autoscaler is a slow feedback loop, so buy headroom
summary: Predict what the autoscaler will do, choose a signal that tracks work, and stop two controllers fighting.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [HPA, VPA, KEDA, Karpenter, Cluster Autoscaler, scale to zero, stabilisation window]
models: [queues-explode, numbers-before-opinions]
check:
  - q: An HPA targets 60% CPU. Four replicas average 90%. How many replicas does it ask for?
    options: ["5", "6", "8", "4"]
    answer: 1
    why: ceil(4 x 90 / 60) is 6.
  - q: A worker service is slow while CPU sits at 20% because it waits on a remote API. What should drive scaling?
    options: ["Memory", "Queue depth or in-flight requests", "A lower CPU target", "Node count"]
    answer: 1
    why: CPU does not track work that is mostly waiting. Scale on what measures the backlog.
  - q: An autoscaler removes nodes and your pods keep being moved during the day. What limits that?
    options: ["A larger CPU request on each pod", "Disruption budgets on pods and nodes", "A liveness probe on each container", "A higher maximum on the HPA"]
    answer: 1
    why: Consolidation is voluntary disruption, so disruption budgets and the autoscaler's settings govern it.
sources:
  - title: "Kubernetes documentation: Horizontal Pod Autoscaling"
    url: https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/
    note: The formula, 15 second loop, tolerance, stabilisation and scale-up rules
  - title: "Kubernetes 1.37 release announcement"
    url: https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/
    note: Scale to zero becomes beta and on by default
  - title: "KEDA documentation: Scaling Deployments"
    url: https://keda.sh/docs/latest/concepts/scaling-deployments/
    note: Event sources and activation from zero
  - title: "Karpenter documentation: Disruption"
    url: https://karpenter.sh/docs/concepts/disruption/
    note: Consolidation and disruption budgets
---
Autoscaling sounds like a promise that capacity follows demand. It does follow, late. Metrics are collected, a controller decides, pods are scheduled, sometimes a machine boots, an image pulls and an app warms up. Plan for the traffic that arrives during that delay.

```predict
q: A Deployment has 4 replicas, a CPU target of 60% and current usage of 65%. What does the autoscaler do?
options: ["Adds one replica", "Adds two replicas", "Nothing", "Removes one replica"]
answer: 2
why: The ratio is 65/60, about 1.08. The default tolerance is 10%, so it is treated as on target.
```

## The formula

The **HorizontalPodAutoscaler** checks every 15 seconds by default:

`desired = ceil(current replicas x current value / target value)`

CPU utilisation is measured against **requests**, not limits. A request set too low makes every pod look overloaded, and too high means it never scales. Fix requests before you touch the autoscaler.

By default it may add up to four pods or double the count every 15 seconds, whichever is more, and it waits out a 300 second window before scaling down. With several metrics it takes the largest answer. The tolerance can be set per autoscaler, a field that became stable in 1.37.

## Choose a signal that means work

CPU suits services that compute. A queue consumer should scale on queue depth or the age of the oldest message; a service that waits on others, on requests in flight. The test of a signal: it rises when users wait longer, and falls when you add a replica.

**KEDA** connects event sources such as queues to the autoscaler and handles the step between zero and one. Kubernetes' own scale to zero is beta since 1.37, for metrics that do not come from the pods themselves.

## Add up the delay

| Step | Example |
|---|---|
| Metric is collected and seen | 30 s |
| Pod is scheduled | 2 s |
| New node boots, if needed | 60 s |
| Image pull and app warm-up | 30 s |

These are example numbers, not measurements. Here the sum is about two minutes. If traffic can grow 20% in two minutes, you need at least 20% spare running now, which means a target nearer 60% than 90%.

## Pods, sizes, nodes

- The **horizontal** autoscaler changes the number of pods.
- The **vertical** autoscaler changes their requests. Do not let both act on CPU or memory: one changes the number the other divides by.
- A **node autoscaler**, Cluster Autoscaler or Karpenter, reacts to pods that cannot be scheduled, not to busy machines. Cluster Autoscaler grows fixed node groups; Karpenter chooses machine types to fit and consolidates them later.

Consolidation saves money by moving pods. Without [disruption budgets](/learn/kubernetes/zero-downtime-rollouts) and honest requests, it moves them at bad moments.

Remove `replicas` from a manifest once an autoscaler owns the number, or every deploy resets it.

```size
small: Do not autoscale. Run two replicas with room to spare. It costs less than the hour you would spend tuning, and behaves the same every day.
medium: Autoscale the one service whose load swings, between a minimum that survives a node loss and a maximum your database can bear. Load test the scale up once.
large: Scale on work signals, set behaviour per service, keep warm spare nodes using low priority placeholder pods and review cost and throttling together.
```

## Where it still bites

A scale up multiplies database connections. An autoscaler can turn a slow database into a dead one by adding clients, so set the maximum from what the dependency can take. Crashing or unready pods confuse the averages. And a sudden spike is over before the loop has finished; for that, [shed load](/learn/designing-for-failure/load-shedding) or keep spare.

## When to ignore it

Flat, predictable load needs a fixed replica count. Daily peaks you know about can be a scheduled change. Both are easier to reason about at 3 a.m.
