---
title: Exit code 137 is a question, not an answer
summary: Tell apart the three ways memory kills a workload, read the evidence, and set limits that include more than the heap.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: cgroup v2, Kubernetes 1.38
terms: [OOMKilled, eviction, page cache, overcommit, working set, oom_score_adj, QoS class, swap]
models: [what-changed]
check:
  - q: A pod shows status Evicted, not OOMKilled. Who ended it?
    options: ["The kernel, inside the container's cgroup", "The kubelet, because the node was short of a resource", "The application itself", "The API server, at random"]
    answer: 1
    why: Eviction is the kubelet reclaiming node resources before the kernel has to. OOMKilled is the kernel's work.
  - q: A Java service with a 2 GB heap setting is OOM killed in a container with a 2 GB limit. Why is that expected?
    options: ["Java ignores limits", "Heap is only part of the process's memory, and stacks, metadata and buffers need room too", "The limit counts twice", "Garbage collection is turned off inside a container"]
    answer: 1
    why: The limit covers everything charged to the cgroup. A heap equal to the limit leaves nothing for the rest.
  - q: The node runs out of memory. Which pod is the kernel most ready to kill?
    options: ["A Guaranteed pod", "A BestEffort pod", "A pod with system-node-critical priority", "The oldest pod"]
    answer: 1
    why: The kubelet gives BestEffort containers the highest oom_score_adj, 1000, and Guaranteed ones -997.
sources:
  - title: "Kubernetes: Node-pressure eviction"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
    note: Eviction order, working set, oom_score_adj by QoS class
  - title: "Kubernetes: Resource management for pods and containers"
    url: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
    note: Memory limits are enforced reactively by OOM kills
  - title: "Linux kernel: Control Group v2"
    url: https://docs.kernel.org/admin-guide/cgroup-v2.html
    note: memory.max, memory.events and memory.oom.group
  - title: "Linux kernel: Overcommit accounting"
    url: https://docs.kernel.org/mm/overcommit-accounting.html
    note: The three overcommit modes
---
137 means a process received SIGKILL. The kernel may have run out of memory for that container, or for the whole node, or the kill had nothing to do with memory. Each has a different fix, and raising the limit only helps one of them.

```predict
q: A container limited to 128 MiB writes a 400 MB file. What happens?
options: ["It is OOM killed at 128 MB", "It finishes, and the kernel drops cache to stay within the limit", "The write fails with a no space left error"]
answer: 1
why: File data sits in page cache, which the kernel can write out and drop. In a test the group hit its limit 300 times and nothing was killed.
```

## What counts

Two kinds of memory matter. **Anonymous** memory is what a program allocated: heap and stacks. Without swap it cannot be moved anywhere. **File** memory is cache of data that also exists on disk, so it can be dropped. Both are charged to the cgroup, and the limit covers the sum.

Linux also promises more memory than it has. By default (`vm.overcommit_memory=0`) it refuses only obvious excess, and pages are given out when first touched. Mode 1 always says yes. Mode 2 enforces a ceiling, so that allocations fail instead of processes being killed later. So a successful `malloc` says nothing about whether the memory is there.

## Three different kills

| Kind | Trigger | What you see | What to do |
|---|---|---|---|
| Container OOM | The cgroup reaches `memory.max` and reclaim cannot help | `OOMKilled`, `oom_kill` in `memory.events` | Find the growth or raise the limit |
| Node OOM | The machine runs out | Kernel messages naming the victim, often an innocent one | Fix requests, so the scheduler sees the truth |
| Eviction | The kubelet crosses a threshold first | Status `Evicted`, a reason in the event | Fix requests or node sizing |

A fourth 137 is not memory at all: a process that ignored SIGTERM until the grace period ran out ([PID 1](/learn/linux/pid-1-and-graceful-shutdown)).

## Read the evidence

A container limited to 64 MiB asked Python for 200 MB:

```text
Killed                  python3 -c "x=bytearray(200*1024*1024)"
child exit 137
oom 1
oom_kill 1
```

The counters are `memory.events` in the container's cgroup. Note that the shell survived and only the child died. Kubernetes on cgroup v2 sets `memory.oom.group`, so there the whole container goes at once.

On the node, `dmesg -T | grep -i -A2 'out of memory'` shows what the kernel chose and why. With `kubectl describe pod`, read the last state and the events.

## Who goes first

When the node is short, the kernel scores processes by memory use plus an adjustment that the kubelet sets: -997 for Guaranteed pods, 1000 for BestEffort, and in between for Burstable, lower when the memory request is larger. Eviction uses a different order: pods using more than they requested go first, by priority and then by how far over they are.

So a request is protection as well as a scheduling hint.

## Size for the whole process

Heap is not memory. A JVM also has metaspace, thread stacks and direct buffers. Go and Python have native allocations outside their own accounting. Set the runtime's ceiling well below the limit, for example `-XX:MaxRAMPercentage` for Java or `GOMEMLIMIT` for Go, and measure the peak under load to choose how far below.

For most services, set memory request equal to limit. Memory cannot be slowed down the way CPU can, so a node that is overbooked on memory settles the bill by killing.

```size
small: Add a memory limit and some swap on a single machine, so a leak slows one service before it takes the database with it.
medium: Request equal to limit, alert on OOM kills and restarts, and keep a graph of usage against limit per service.
large: Decide per workload class where overbooking is allowed. Kubernetes supports node swap (stable since 1.34), which suits cold memory and rarely suits databases.
```

## Where it still catches you

Cache is not always harmless. The kubelet treats active file cache as part of the working set, so heavy I/O can look like memory pressure and cause eviction.

With no swap and little memory left, the kernel may drop the pages of your own program code and read them back again and again. The machine is alive and doing nothing useful. Memory pressure (`memory.pressure`) shows it before the OOM killer acts.

A database deserves care. PostgreSQL's documentation warns that the OOM killer can take the postmaster and advises protecting it.

## When to ignore it

One OOM kill in a month on a stateless service with three replicas may not be worth a day of profiling. A rising sawtooth of memory is, because the interval only gets shorter as traffic grows.
