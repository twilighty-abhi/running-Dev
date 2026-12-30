---
title: The scheduler books what you asked for, not what you use
summary: Read a Pending pod, and place replicas so that one dead node does not take the whole service.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [scheduler, filter, score, taint, toleration, topology spread, priority, preemption]
models: [find-the-constraint, blast-radius]
check:
  - q: Nodes run at 15% CPU, yet new pods stay Pending with "Insufficient cpu". Why?
    options: ["The metrics are wrong", "Existing pods' requests already reserve the CPU", "The scheduler is overloaded", "Limits are set too low"]
    answer: 1
    why: Scheduling adds up requests. A node can be idle and fully booked. Lower the inflated requests, or add nodes.
  - q: You taint GPU nodes and give GPU jobs a matching toleration. Some GPU jobs land on ordinary nodes. Why?
    options: ["Tolerations permit a node but do not attract to it", "The taint expired", "Priority overrides taints", "The toleration must be on the node"]
    answer: 0
    why: A taint keeps others out. To keep your own jobs in, add node affinity or a node selector as well.
  - q: You require that no two replicas share a node, and run 3 replicas on 3 nodes with a surge of 1. What happens on rollout?
    options: ["It completes normally", "The extra pod cannot be placed", "Two old pods are removed first", "The rule is ignored during rollouts"]
    answer: 1
    why: Every node already holds a replica, so the fourth has nowhere to go. A spread constraint, or a surge of zero with one unavailable, avoids the wedge.
sources:
  - title: "Kubernetes documentation: Scheduling framework"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/
    note: Filter, score, serial scheduling cycles, binding
  - title: "Kubernetes documentation: Taints and tolerations"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
    note: Effects, and why affinity is needed to dedicate nodes
  - title: "Kubernetes documentation: Topology spread constraints"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/
    note: maxSkew, whenUnsatisfiable, matchLabelKeys, built-in defaults
  - title: "Kubernetes documentation: Pod priority and preemption"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
    note: Preemption, and best effort treatment of disruption budgets
  - title: "Kubernetes documentation: Scheduler performance tuning"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/scheduler-perf-tuning/
    note: Node sampling in large clusters
---
The scheduler does one thing: it picks a node for each new pod. It decides from the numbers in your manifests, not from what the machines are doing. Most scheduling surprises come from that.

```predict
q: A node has 4 CPUs. Three pods on it each request 1.3 CPU and each use 0.1. A pod requesting 0.5 CPU arrives. Where can it go?
options: ["On this node, which is nearly idle", "Not on this node", "On this node, after the others are throttled", "Wherever usage is lowest"]
answer: 1
why: 3 x 1.3 is 3.9 CPU already booked. Only 0.1 is unbooked, whatever the usage graph says.
```

## Filter, then score

For each pending pod the scheduler **filters** out nodes that cannot take it, then **scores** the rest and picks the best. Filters are hard rules: enough unbooked CPU and memory, taints tolerated, node affinity met, volume reachable from that zone. Scores are preferences: spread, images already present, balance.

When no node passes, the event says how many failed each rule. This one is from a three node test cluster, for a pod asking for 64 CPUs:

```text
0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient cpu.
preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.
```

Read it as arithmetic. The three reasons must cover every node. Here one is the control plane, which is tainted, and two are too small.

## Keeping replicas apart

Three replicas on one node is one replica with extra steps. State what you want:

```yaml
# In the pod template spec
topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels: { app: web }
    matchLabelKeys: [pod-template-hash]
```

`maxSkew` is how uneven the groups may be. `ScheduleAnyway` makes it a preference; `DoNotSchedule` makes it a rule that can leave pods Pending. `matchLabelKeys` counts each rollout's pods separately, so old pods do not distort the picture for new ones. It is still marked beta, and on by default.

Prefer this to required anti-affinity, which caps replicas at the number of nodes.

**Taints** work from the other side: a node repels pods that lack a matching toleration. A toleration is permission, not attraction. To reserve nodes you need the taint and an affinity rule.

## Priority decides who loses

A **PriorityClass** ranks pods. If a high priority pod fits nowhere, the scheduler may **preempt**: evict lower priority pods to make room. It tries to respect disruption budgets and will break them if it has no other choice. Give customer serving pods a higher class than batch work, and use few classes, or everything ends up "critical".

The scheduler never moves a running pod. After you add nodes, old pods stay where they were. Rolling the Deployment spreads them; the separate descheduler project can do it continuously.

```size
small: Set requests, and nothing else. On one or two nodes, spreading rules mostly create Pending pods.
medium: Spread across nodes and zones with ScheduleAnyway, and define two or three priority classes. Check that the cluster can lose one node and still place everything.
large: Make spread a rule where it protects availability, pair it with node autoscaling, and watch pending time. The default scheduler samples only part of a big cluster, so placement is good and not optimal.
```

## Where it still bites

Scheduling is one pod at a time by default. A job that needs eight workers together can get six, hold them and wait for ever. Gang scheduling is arriving in recent releases, still in beta for much of it, so check its stage in your version before you rely on it. Zonal disks also pin pods: a volume in zone A makes every node in zone B fail the filter.

## When to ignore it

If requests are honest and you have spare room on three nodes across zones, the defaults already spread softly. Add rules after a placement has hurt you, or where you can say which failure the rule survives. [Practise packing](/labs/packing) to see how requests strand capacity.
