---
title: CPU limits slow you down, memory limits kill you
summary: Set requests and limits on purpose, tell an OOM kill from an eviction, and resize without a restart.
level: operate
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38, cgroup v2
terms: [requests, limits, QoS, OOMKilled, eviction, throttling, resize]
models: [numbers-before-opinions]
check:
  - q: A container limited to 400m runs a tight single thread loop. What does it experience?
    options: ["A kill after the first excess", "About 40 ms of running in each 100 ms, then a pause", "A steady 40% clock speed", "Eviction from the node"]
    answer: 1
    why: The limit is a time budget per period. CPU excess is throttled, never killed.
  - q: A pod is Failed with reason Evicted. Another container shows OOMKilled and restarted in place. What is the difference?
    options: ["The kubelet removed the first, the kernel killed the second", "Both are the kernel", "Both are the scheduler", "The first hit its own memory limit"]
    answer: 0
    why: Eviction is the kubelet protecting the node and removes the whole pod. OOMKilled is the kernel ending a process that ran out of memory, often at its cgroup limit.
  - q: The node is short of memory. Which pod is the kubelet most likely to evict first?
    options: ["A pod using less than its request", "A pod far above its request with low priority", "A Guaranteed pod within limits", "The oldest pod"]
    answer: 1
    why: The kubelet ranks by whether usage exceeds requests, then by priority, then by how far above. An honest request is protection.
sources:
  - title: "Kubernetes documentation: Resource management for pods and containers"
    url: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
    note: Requests drive scheduling; CPU limits throttle, memory limits OOM kill
  - title: "Kubernetes documentation: Node-pressure eviction"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
    note: Thresholds, ranking, grace periods, disruption budgets ignored, oom_score_adj
  - title: "Linux kernel: CFS bandwidth control"
    url: https://docs.kernel.org/scheduler/sched-bwc.html
    note: Quota, period and the throttling counters
  - title: "Kubernetes documentation: Resize CPU and memory assigned to containers"
    url: https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/
    note: In-place resize, resize policy, QoS class cannot change
---
A **request** is what the scheduler books for you. A **limit** is a ceiling the kernel enforces. The two resources behave differently at the ceiling: too much CPU makes you wait, too much memory gets you killed. Settings that treat them alike go wrong.

```predict
q: A container has a CPU limit of 400m and spins in a loop for 5 seconds. Roughly how much CPU time does it get?
options: ["5 seconds, the node is idle", "2 seconds", "0.4 seconds", "It is killed"]
answer: 1
why: 400m is 40 ms in every 100 ms period, so 40% of 5 seconds. Idle CPUs on the node do not change that.
```

## The throttle, measured

That limit appears in the container's cgroup as `cpu.max`, quota then period in microseconds:

```text
$ cat /sys/fs/cgroup/cpu.max
40000 100000
$ cat /sys/fs/cgroup/cpu.stat      # after 5 s of busy loop
usage_usec 2065076
nr_periods 54
nr_throttled 50
throttled_usec 2022062
```

2 seconds of CPU, and throttled in 50 periods. The budget covers all threads together, so sixteen threads can spend 40 ms of quota in under 3 ms and then all stop. Average usage looks modest while the slow requests get much slower. [CPU throttling](/learn/linux/cpu-throttling) takes this apart.

## Memory has no slow lane

Exceed a memory limit and the kernel may kill a process. The pod shows `OOMKilled`, exit code 137, and restarts if its policy allows. That is different from **eviction**, where the kubelet sees the node running low and removes whole pods.

| | OOM kill | Eviction |
|---|---|---|
| Decided by | kernel | kubelet |
| Because | a memory ceiling was hit | the node is short of memory or disk |
| Removes | a process or container | the pod |
| Disruption budget | ignored | ignored |

The default hard eviction line on Linux is less than 100Mi of memory available, and at that line pods get no grace period. The kubelet picks victims by usage above request, then priority, then the size of the excess.

## QoS class follows from your numbers

- **Guaranteed:** every container has CPU and memory limits equal to its requests.
- **BestEffort:** no requests or limits at all. First to suffer.
- **Burstable:** everything else. Most workloads.

## A default that holds up

- Set a CPU **request** from observed usage at a busy time. It also sets your share when the node is contended.
- Set a memory **request equal to the limit**, sized from the peak with room to spare. You then cannot be scheduled on the strength of memory you will later need.
- Set a CPU **limit** only where you need isolation or predictable billing. Good engineers disagree here: limits protect neighbours and make performance repeatable, and they also leave idle CPU unused.

```yaml
resources:
  requests: { cpu: 250m, memory: 512Mi }
  limits: { memory: 512Mi }
```

Tell the runtime about its box. A JVM or Go service that sizes itself from the node's CPU count will start far too many threads.

## Resize without a restart

Since 1.35, CPU and memory can change on a running pod through the `resize` subresource:

```bash
kubectl patch pod web-0 --subresource resize -p \
  '{"spec":{"containers":[{"name":"web","resources":{"requests":{"cpu":"300m"}}}]}}'
```

The QoS class cannot change, and a memory change may still need a restart, per the container's `resizePolicy`. If the node has no room, the resize waits as `Deferred` or is refused as `Infeasible`, so check the pod's conditions. A patch to a pod is lost when its Deployment replaces it: change the template too. Version 1.38 makes pod level resources and their resize stable.

```size
small: A memory request and limit on everything, and a small CPU request. Skip CPU limits.
medium: Review requests against a month of usage, and alert on restarts with reason OOMKilled and on throttled periods. Add a LimitRange so nothing arrives with no requests.
large: Automate recommendations, keep system components in reserved capacity and treat request accuracy as money, since it decides how many nodes you buy.
```

## Where it still bites

Memory counted against you includes file cache that is in active use, so a service that reads large files can look hungrier than its heap. A limit copied from a blog post fails at the first peak. And an application with a slow leak turns a tight limit into a restart every few hours, which is better than a dead node but still a bug.

## When to ignore it

On a single machine running one app, limits mostly stop you using hardware you own. Keep the requests and set a memory limit so that one leak cannot take the host.
