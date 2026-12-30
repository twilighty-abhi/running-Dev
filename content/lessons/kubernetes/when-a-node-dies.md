---
title: A dead node takes about six minutes to replace, by default
summary: Know the timeline after a node goes silent, what will not move by itself, and when it is safe to force it.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.37 and 1.38
terms: [node failure, NotReady, unreachable taint, toleration, lease, out-of-service, Multi-Attach]
models: [static-stability, blast-radius]
check:
  - q: A node loses power. Five minutes later its Deployment pods still show Running. Is the cluster broken?
    options: ["Yes, detection has failed", "No, eviction is not due until about 50 s plus 300 s", "Yes, the scheduler is stopped", "No, Deployments never replace them"]
    answer: 1
    why: The node is marked unknown after the grace period, and pods tolerate that for 300 seconds by default before they are evicted.
  - q: A StatefulSet pod on a dead node stays Terminating. Why is no replacement created?
    options: ["The scheduler has no room", "The old pod might still be running", "Its volume is too large", "StatefulSets cannot reschedule"]
    answer: 1
    why: Silence is not proof of death. A second pod with the same identity could corrupt data, so a person or a fencing system must say the old one is gone.
  - q: When is it safe to add the out-of-service taint?
    options: ["As soon as the node is NotReady", "After you have confirmed the machine is powered off", "When the pods are Terminating", "Never on a stateful workload"]
    answer: 1
    why: The taint force deletes pods and detaches volumes. A node that is only cut off may still be writing to them.
sources:
  - title: "Kubernetes documentation: Nodes"
    url: https://kubernetes.io/docs/concepts/architecture/nodes/
    note: Heartbeats, node controller and eviction rate limits
  - title: "Kubernetes: kube-controller-manager reference"
    url: https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/
    note: 50 s grace period, eviction rates, zone and cluster size thresholds
  - title: "Kubernetes: kube-apiserver reference"
    url: https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/
    note: Default 300 s tolerations
  - title: "Kubernetes documentation: Node shutdowns"
    url: https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/
    note: The out-of-service taint and its precondition
  - title: "Kubernetes documentation: Force delete StatefulSet pods"
    url: https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/
    note: At most one semantics and the risk of forcing
---
When a machine stops answering, Kubernetes moves slowly on purpose. From the control plane, a dead node and a disconnected one look exactly alike, and acting fast on the second one does damage.

If your service needs to survive a node without a six minute gap, replicas must already be running somewhere else.

```predict
q: You power off a worker node. Roughly when does Kubernetes start replacing its Deployment pods?
options: ["Within 10 seconds", "After about a minute", "After about six minutes", "Never, without a person"]
answer: 2
why: About 50 seconds to declare the node unknown, then the default toleration of 300 seconds before eviction.
```

## The timeline, measured

A three node test cluster, one worker stopped:

| Time | What changed |
|---|---|
| 0 s | the machine stops |
| 43 s | node `NotReady`, taint `node.kubernetes.io/unreachable`; its pods drop out of ready endpoints |
| 343 s | pods marked `Terminating`; the Deployment creates replacements |
| 346 s | replacements running |
| later | the StatefulSet pod is still `Terminating`, with no replacement |

The kubelet keeps a **Lease** object fresh as its heartbeat. The controller allows 50 seconds of silence by default; it measures from the last heartbeat, so the gap you see is a little shorter. Every pod gets a toleration of 300 seconds for an unreachable node unless it sets its own.

Traffic is handled first. Once the node is unknown, its pods are no longer ready endpoints. Until then, for the best part of a minute, some requests go to a machine that is not there. Clients need timeouts and [a retry](/learn/designing-for-failure/retries-without-self-harm).

## What stays stuck

The evicted pods stay `Terminating`, since no kubelet can confirm they stopped. A Deployment does not care and makes new ones. A **StatefulSet** will not create a second `db-0` while the first might exist. A volume that only one node may mount can stay attached to the dead one, and a replacement then waits with a `Multi-Attach` error.

## Telling the cluster it is really gone

First confirm, with the cloud console or power control, that the machine is off. Then:

```bash
kubectl taint nodes worker-2 \
  node.kubernetes.io/out-of-service=nodeshutdown:NoExecute
```

This force deletes the pods there and detaches their volumes at once. Remove the taint yourself when the node is repaired or replaced. On a node that is alive but cut off, it can leave two writers on one disk.

## The brakes

Suppose most of a zone goes silent. The likely fault is the network or the control plane, not every machine. The controller normally evicts at 0.1 nodes a second. When at least 55% of a zone is unhealthy it slows to 0.01, and stops altogether in clusters of 50 nodes or fewer. If every zone looks dead, it evicts nothing.

```size
small: With one or two nodes, a dead one is an outage whatever the timers say. Know how to rebuild it.
medium: Two or more replicas spread across nodes and zones, spare room to reschedule, and a written out-of-service step for stateful pods.
large: Automate repair. Detect, fence by powering off, then replace the machine. Shorten tolerations only for services that need it and can stand false alarms.
```

## Where it still bites

Lowering `tolerationSeconds` recovers faster and also reshuffles pods on every brief network blip. A half dead node, with a full disk or a hung container runtime, may keep heartbeating while its pods fail. And replacements need capacity: if the other nodes are full, they sit Pending.

## When to ignore it

Stateless services with spare replicas ride through this unattended. Do not tune timers for them. Spread the pods and go to bed.
