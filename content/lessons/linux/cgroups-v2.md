---
title: The files that run your cluster are in /sys/fs/cgroup
summary: Read a container's real limits, usage, kills, throttling and stalls straight from the kernel, and know which number answers which question.
level: operate
minutes: 9
verified: 2026-12-31
applies: cgroup v2, Kubernetes 1.36 and later
terms: [cpu.max, cpu.weight, memory.max, memory.high, memory.events, PSI, pressure stall information]
models: [make-it-visible, find-the-constraint]
check:
  - q: A container's memory.current is close to memory.max, but memory.events shows oom_kill 0 and the file line in memory.stat is large. Is it about to die?
    options: ["Yes, at the next allocation", "Probably not, much of it is page cache the kernel can drop", "Yes, because current includes swap only", "No, the limit is advisory"]
    answer: 1
    why: memory.current includes page cache charged to the group. Clean cache is reclaimed before anything is killed, so look at anon memory and memory.events.
  - q: CPU pressure shows some avg10=40. What does that say?
    options: ["The CPU is 40% busy", "At least one task was stalled waiting for CPU 40% of the last ten seconds", "Forty tasks are queued for a CPU right now", "The limit is 40% of one core"]
    answer: 1
    why: PSI measures time spent waiting, not time spent working. A machine can be moderately busy and still make tasks wait.
  - q: Two containers have CPU requests but no limits, on an otherwise idle node. One wants four cores. What happens?
    options: ["It is held to the CPU amount it requested", "It can use the idle cores, because weight matters only under contention", "It is killed", "It is throttled every period"]
    answer: 1
    why: A request becomes a weight, which divides CPU when there is competition. Only a limit, written to cpu.max, stops use of idle CPU.
sources:
  - title: "Linux kernel: Control Group v2"
    url: https://docs.kernel.org/admin-guide/cgroup-v2.html
    note: Meaning and defaults of the cpu, memory and pids files
  - title: "Linux kernel: PSI, Pressure Stall Information"
    url: https://docs.kernel.org/accounting/psi.html
    note: The some and full lines and the averaging windows
  - title: "Kubernetes: The shift to cgroups v2"
    url: https://kubernetes.io/blog/2026/10/06/kubernetes-cgroups-v2-shift/
    note: cgroup v1 deprecation, the 1.35 default, memory.oom.group
  - title: "Kubernetes: PSI metrics graduate to GA in 1.36"
    url: https://kubernetes.io/blog/2026/05/12/kubernetes-v1-36-psi-metrics-ga/
    note: Kubelet pressure metrics
  - title: "Kubernetes: A new conversion formula from CPU shares to CPU weight"
    url: https://kubernetes.io/blog/2026/01/30/new-cgroup-v1-to-v2-cpu-conversion-formula/
    note: Why the same request can give a different cpu.weight after a runtime upgrade
---
Every limit in your pod spec ends as a number in a small file. So does the evidence that the limit hurt. When a dashboard and a symptom disagree, read the files.

cgroup v2 is one tree of groups. Each directory holds the processes, limits and counters for one group. Inside a container, `/sys/fs/cgroup` usually shows its own group. On a node, `cat /proc/<pid>/cgroup` gives the path to add to `/sys/fs/cgroup`.

```predict
q: A container has a CPU request of 500m and no limit. What does its cpu.max contain?
options: ["50000 100000", "max 100000", "500 1000"]
answer: 1
why: A request never writes a ceiling. It sets cpu.weight. Only a limit puts a number in the first field of cpu.max.
```

## The short list

| File | What it tells you |
|---|---|
| `cpu.max` | Quota and period in microseconds. `max 100000` means no ceiling |
| `cpu.weight` | Share of CPU when there is competition. Default 100 |
| `cpu.stat` | Periods, throttled periods, time throttled |
| `memory.max` | Hard limit. Over it, with nothing to reclaim, the OOM killer runs |
| `memory.high` | Soft ceiling: reclaim and slow down, never kill |
| `memory.current` | Memory charged to the group, page cache included |
| `memory.stat` | The breakdown: `anon` is heap and stacks, `file` is cache |
| `memory.events` | How often `high`, `max`, `oom` and `oom_kill` happened |
| `pids.max` | Cap on processes and threads |
| `cpu.pressure`, `memory.pressure`, `io.pressure` | Time spent stalled |

## Accounting that surprises people

Writing a 400 MB file inside a container limited to 128 MiB did not kill it. Afterwards:

```text
memory.current  132898816
anon            274432
file            127008768
max 300         # memory.events: hit the limit 300 times
oom 0
oom_kill 0
```

The group filled up with page cache, reached its limit 300 times, and each time the kernel threw cache away. A high `memory.current` alone means little. `anon` close to the limit means trouble, and `oom_kill` above zero means it already happened.

## Pressure tells you who is waiting

Utilisation says how busy a resource is. Pressure stall information (PSI) says how long work waited for it. This is `cpu.pressure` from a container that was being throttled:

```text
some avg10=13.67 avg60=6.85 avg300=1.81 total=5798907
full avg10=13.67 avg60=6.85 avg300=1.81 total=5798898
```

`some` is the share of time at least one task was stalled. `full` is the share when all the group's non-idle tasks were stalled at once. The averages cover 10, 60 and 300 seconds, and `total` is stalled microseconds, which you can sample yourself.

Kubernetes 1.36 made PSI a stable kubelet metric, per node, pod and container. Graph it beside utilisation. The same files under `/proc/pressure/` describe the whole machine.

## Requests, weights and a formula that moved

A CPU request becomes `cpu.weight`. The conversion lives in the low-level runtime, not in Kubernetes, and recent runc and crun releases changed it. A 100m request used to give weight 4, well under the default of 100 that other groups get. The new formula gives 17. So the same manifest can behave differently under contention after a node upgrade, and any tool that works backwards from weight to request is now wrong.

## cgroup v1 is on the way out

Since Kubernetes 1.35 the kubelet refuses to start on a v1 node unless you override it. If you upgrade nodes that still use v1, check first: `stat -fc %T /sys/fs/cgroup` prints `cgroup2fs` on v2.

One change in behaviour matters. On v2 the kubelet sets `memory.oom.group`, so an OOM kill takes every process in the container together. On v1 it could kill one worker and leave a half-working container. Software that expects to lose a child and carry on will now restart whole.

```size
small: You need none of this daily. Know memory.events and cpu.stat exist, and read them the first time something is slow or keeps restarting.
medium: Collect throttled periods, OOM kills and PSI from the kubelet or your node agent. Alert on OOM kills and on sustained pressure, not on CPU percentage.
large: Use pressure to decide where headroom is. Compare PSI by node pool and kernel, and recheck any tool that reads cpu.weight after a runtime upgrade.
```

## Where it catches you

The kubelet counts active page cache as memory it cannot reclaim, so a pod that reads and writes heavily can push a node into eviction while most of that memory is cache. The documented workaround is a memory request equal to the limit.

PSI shows that something waited, not why. It points you at CPU, memory or I/O, and you still need the other files or a profile.

## When to ignore it

If your platform shows throttling, OOM kills and restarts already, do not build a second pipeline that scrapes the same files. Read them by hand when the platform's number looks wrong.
