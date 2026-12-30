---
title: A service can be throttled while its CPU graph looks idle
summary: Find CPU throttling from the kernel's counters and choose between raising the limit, removing it and sizing the runtime to fit.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: Linux 5.4 and later, cgroup v2, Go 1.25
terms: [CFS quota, throttling, cpu.max, nr_throttled, GOMAXPROCS, CPU limit, latency]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: A container has a limit of 1 CPU and runs 20 busy threads on a 20 core node. What happens in each 100 ms period?
    options: ["Each thread runs 100 ms", "The quota is spent in about 5 ms, then all wait about 95 ms", "One thread runs and 19 never do", "Nothing unusual, the average is within limit"]
    answer: 1
    why: The quota is 100 ms of CPU time shared by all threads. Twenty of them spend it twenty times as fast.
  - q: Which number shows that a CPU limit is hurting?
    options: ["CPU utilisation", "Load average of the node", "nr_throttled divided by nr_periods", "memory.current"]
    answer: 2
    why: It is the share of runnable periods in which the group ran out of quota. Utilisation averages the problem away.
  - q: A latency-sensitive service is throttled. Its request is honest and the node has spare CPU. What is the usual first move?
    options: ["Raise or remove the CPU limit, keeping the request", "Lower the request so it schedules on a bigger node", "Add a memory limit", "Lengthen client timeouts"]
    answer: 0
    why: The request still guarantees a share under contention. The limit only forbids using CPU that was idle anyway.
sources:
  - title: "Linux kernel: CFS Bandwidth Control"
    url: https://docs.kernel.org/scheduler/sched-bwc.html
    note: Quota, period, 5 ms slices and burst
  - title: "Indeed: Unthrottled, part 1"
    url: https://engineering.indeedblog.com/blog/2019/12/unthrottled-fixing-cpu-limits-in-the-cloud/
    note: The 0.4 CPU worked example and the throttled percentage
  - title: "Indeed: Unthrottled, part 2"
    url: https://engineering.indeedblog.com/blog/2019/12/cpu-throttling-regression-fix/
    note: The kernel bug and the versions that carry the fix
  - title: "Go blog: Container-aware GOMAXPROCS"
    url: https://go.dev/blog/container-aware-gomaxprocs
    note: Go 1.25 follows the cgroup CPU limit
  - title: "Kubernetes: Resource management for pods and containers"
    url: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
    note: CPU limits are enforced by throttling
---
A CPU limit is not a share of a core that trickles out evenly. It is a budget per 100 milliseconds. Spend it early and every thread in the container stops until the next period, however idle the machine is.

```predict
q: A request needs 200 ms of CPU on one thread. The container is limited to 0.4 CPU and the node is otherwise idle. How long does it take?
options: ["200 ms", "About 440 ms", "About 500 ms"]
answer: 1
why: It gets 40 ms in each 100 ms period. Four periods give 160 ms, each followed by a 60 ms wait, and the last 40 ms runs at the start of the fifth, at 440 ms.
```

## Where the number lives

A limit of 0.4 writes `40000 100000` to `cpu.max`: 40,000 microseconds of CPU in every period of 100,000. The kernel hands the quota to CPUs in slices of 5 ms as threads want to run. When none is left, those threads wait for the refill.

Threads spend it in parallel. With a limit of 1 CPU and 20 busy threads on 20 cores, 100 ms of quota lasts 5 ms. Then nothing runs for 95 ms.

## A measurement

A test program handled a "request" by starting eight processes that each burn 50 ms of CPU, then slept 1.6 s and repeated, twenty times.

| Limit | Median | `nr_throttled` / `nr_periods` |
|---|---|---|
| None (10 CPUs visible) | 63 ms | none |
| 1 CPU | 396 ms | 80 / 121 |

The limited run used 8.6 seconds of CPU over about 40 seconds: a fifth of its limit on average. Two thirds of its runnable periods were still throttled, and requests were six times slower.

## Detect it

Take two samples of `cpu.stat` and divide the differences.

```text
nr_periods 121
nr_throttled 80
throttled_usec 45871380
```

`nr_throttled / nr_periods` is the figure to graph. `throttled_usec` adds up waiting across CPUs, so it grows with thread count and is hard to compare between services. In Prometheus the same pair comes from cAdvisor:

```promql
rate(container_cpu_cfs_throttled_periods_total[5m])
  / rate(container_cpu_cfs_periods_total[5m])
```

As a rule of thumb, look when it stays above a few percent on a service where latency matters. A batch job can be throttled all day and not care.

## Make the runtime fit

Runtimes that see 64 cores make pools for 64 cores, then run them inside a 2 CPU budget. Since Go 1.25, `GOMAXPROCS` defaults to the CPU limit when that is lower than the core count, rounded up, and follows changes to it. It follows the limit, not the request. For other runtimes, set the worker or thread count yourself and check what the runtime detected.

## Should you set a limit at all?

This is argued, and both sides have a point.

**Leave it off.** The request already becomes a weight that guarantees a share under contention. A limit mostly turns idle CPU into latency.

**Set it.** Performance then does not depend on who the neighbours are, capacity tests mean something, tenants cannot crowd each other, and pinning CPUs to a Guaranteed pod requires it.

A workable position: honest requests everywhere, no CPU limit on latency-sensitive services you trust, limits on batch work and on anyone else's code. Keep memory limits either way.

```size
small: With one app on one machine, set no CPU limit. There is nobody to protect from it.
medium: Graph the throttled ratio per service. Where it is high and latency matters, raise or remove the limit and set requests from measured use. The packing lab shows what requests cost.
large: Make a written policy per workload class, check runtime thread settings in the service template, and watch CPU pressure as well as throttling.
```

[Try requests against use](/labs/packing) before you change them across a fleet.

## Where it still bites

Kernels had their own bug here. After a change in 4.18, small leftovers of quota on each CPU expired every period, and on machines with many cores, programs with many short-lived bursts were throttled far below their limit. Indeed traced it, and reported worst-case latency in one application falling from over two seconds to 30 ms. The fix is in 5.4 and was backported to 4.14.154, 4.19.84 and 5.3.9. Distribution kernels vary, so measure.

The kernel also has `cpu.max.burst`, which lets unused quota be saved for a spike. It defaults to 0, and you should not assume your platform lets you set it.

Removing limits is not free either. A service that quietly uses three times its request will slow down on the day the node is full. Raise the request to match.

## When to ignore it

If p99 latency is within target and nobody is waiting on the service, a throttled ratio is a curiosity. See [slow at ten percent CPU](/incidents/slow-at-ten-percent-cpu) for the case where somebody is.
