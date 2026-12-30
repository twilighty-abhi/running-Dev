---
title: A pod being deleted can still be sent new requests
summary: Set surge, readiness, shutdown and disruption budgets so that a deploy or a drain drops nothing.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [rolling update, maxSurge, maxUnavailable, PodDisruptionBudget, preStop, drain, grace period]
models: [chestertons-fence, follow-one-request]
check:
  - q: A Deployment has 10 replicas and the default rolling update settings. What is the lowest number of available pods during a rollout?
    options: ["7", "8", "9", "10"]
    answer: 1
    why: maxUnavailable is 25%, rounded down, so 2 of 10. maxSurge rounds up to 3, so there can be up to 13 pods.
  - q: Users see a few 502 errors on every deploy. Pods exit cleanly on SIGTERM, at once. What is the likely fix?
    options: ["A shorter grace period", "A short preStop sleep, then drain", "More replicas", "A faster readiness probe"]
    answer: 1
    why: Routing learns about the deletion in parallel with the signal. Exiting at once closes the door while traffic is still arriving.
  - q: A PodDisruptionBudget has minAvailable 3 on a Deployment with 3 replicas. What happens during a node drain?
    options: ["The drain moves one pod at a time", "Evictions are refused and the drain stalls", "The budget is ignored for drains", "A fourth pod is created first"]
    answer: 1
    why: No disruption is ever allowed, so every eviction gets 429. A drain does not add a replacement first.
sources:
  - title: "Kubernetes documentation: Deployments"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
    note: Surge and unavailable defaults and rounding, progress deadline
  - title: "Kubernetes documentation: Container lifecycle hooks"
    url: https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/
    note: preStop runs before the signal and counts against the grace period; sleep action
  - title: "Kubernetes documentation: Pod lifecycle"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
    note: Termination order and the 30 second default
  - title: "Kubernetes documentation: Disruptions"
    url: https://kubernetes.io/docs/concepts/workloads/pods/disruptions/
    note: What a PodDisruptionBudget covers, and what it does not
---
A rolling update replaces pods a few at a time, and by default it looks safe. Users still see errors, usually at the two edges: a new pod gets traffic before it is ready, or an old pod stops before the network has stopped sending to it.

```predict
q: You delete a pod. Which happens first, removing it from the Service's rules on every node, or sending it SIGTERM?
options: ["The rules are removed, then the signal is sent", "The signal is sent, then the rules are removed", "Neither is guaranteed to be first", "Both are one atomic step"]
answer: 2
why: The kubelet and the networking components each react to the deletion on their own. Nothing makes one wait for the other.
```

## How many pods move at once

`maxSurge` is how many extra pods may exist, `maxUnavailable` how many may be missing. Both default to 25%; surge rounds up and unavailable rounds down. With 10 replicas that is at most 13 pods and at least 8 available. With small services, say it in numbers: `maxSurge: 1, maxUnavailable: 0` never dips below full strength and needs room for one more pod.

Readiness decides what "available" means. Without a probe a pod counts as ready as soon as its containers start. Add `minReadySeconds` to catch a pod that becomes ready and dies ten seconds later.

A rollout that cannot progress is marked failed after `progressDeadlineSeconds`, 600 by default. It is not rolled back. Your pipeline has to notice, with `kubectl rollout status`.

## The shutdown race

On deletion, two things start together. The kubelet runs the `preStop` hook, then sends SIGTERM, then SIGKILL when the grace period ends, 30 seconds by default. Meanwhile the pod is marked terminating in its EndpointSlice, and proxies and load balancers update at their own speed.

So wait before you stop, then stop politely:

```yaml
# In the pod template spec
terminationGracePeriodSeconds: 45
containers:
  - name: web
    lifecycle:
      preStop:
        sleep: { seconds: 10 }
```

The sleep looks like a hack. It is an honest answer to the lack of any "everyone has stopped sending" signal. Ten seconds is a starting point; measure how long your load balancer takes to deregister a target.

After SIGTERM the app should stop accepting, finish what it has, and close idle keep-alive connections. The hook's time counts against the grace period, so the period must exceed sleep plus your longest request: 10 plus 30 needs more than 40. Check too that your process receives the signal at all. A shell script as [process 1](/learn/linux/pid-1-and-graceful-shutdown) often swallows it.

## Budgets protect against helpers, not against failures

A **PodDisruptionBudget** limits voluntary evictions: node drains, autoscaler scale down. It does not stop a node crashing, a kubelet eviction, a direct delete or your own rollout.

```yaml kubernetes title="pdb.yaml"
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: web }
spec:
  maxUnavailable: 1
  unhealthyPodEvictionPolicy: AlwaysAllow
  selector:
    matchLabels: { app: web }
```

A budget that allows zero stops every upgrade. The API answers each eviction with `Cannot evict pod as it would violate the pod's disruption budget`. `AlwaysAllow` lets a drain remove pods that are already unhealthy, which otherwise can block it for ever.

```size
small: A readiness probe, maxSurge 1 and maxUnavailable 0, and a signal handler. With one replica, a budget only gets in the way.
medium: Add the preStop sleep, two or more replicas with a budget of maxUnavailable 1, and watch error rate during one real deploy.
large: Test drains under load, stage rollouts with a canary, and fail a pipeline that leaves a Deployment past its progress deadline.
```

## Where it still bites

Long lived connections outlast any sleep. A WebSocket or gRPC stream is cut at the end of the grace period unless the server asks clients to reconnect. And a change that is wrong but passes readiness rolls out fully and on time. Rolling updates protect capacity, not correctness; for that see [canaries](/learn/safe-delivery/canary-size).

## When to ignore it

An internal tool that may blink for a few seconds needs none of this beyond a probe. Say so, and spend the hour elsewhere.
