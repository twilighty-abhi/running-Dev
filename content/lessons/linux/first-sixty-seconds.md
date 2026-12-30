---
title: Look at every resource once before you believe any theory
summary: Run a fixed first pass on a sick Linux host, read what each command says, and add the container checks the classic list misses.
level: diagnose
minutes: 9
verified: 2026-12-31
terms: [USE method, load average, vmstat, iostat, dmesg, saturation, utilisation, PSI]
models: [follow-one-request, what-changed, find-the-constraint]
check:
  - q: Load average is 40 on an 8 core host and CPU is mostly idle. What is a likely explanation?
    options: ["The load figure is a sampling error and can be ignored here", "Many tasks are in uninterruptible sleep, waiting on a disk or network filesystem", "The CPU governor is off", "Swap is disabled"]
    answer: 1
    why: Linux counts tasks in uninterruptible sleep in the load average, so load can be high while the CPU does nothing.
  - q: In the USE method, what is saturation?
    options: ["The percentage of time a resource was busy", "Work waiting that the resource cannot yet serve", "The number of errors", "The cost of the resource"]
    answer: 1
    why: A resource can average 60% busy and still queue work in bursts. The queue is what users feel.
  - q: vmstat shows si and so busy on a database host. What does that tell you?
    options: ["The network is saturated", "Memory is being swapped in and out", "Interrupts are failing", "The disks are full"]
    answer: 1
    why: si and so are memory moved from and to swap per second. Sustained traffic there means memory is short.
sources:
  - title: "Brendan Gregg: The USE method"
    url: https://www.brendangregg.com/usemethod.html
    note: Utilisation, saturation and errors for every resource
  - title: "Brendan Gregg: Linux performance analysis in 60 seconds"
    url: https://www.brendangregg.com/blog/2015-12-03/linux-perf-60s-video.html
    note: The checklist used at Netflix
  - title: "Brendan Gregg: Linux load averages"
    url: https://www.brendangregg.com/blog/2017-08-08/linux-load-averages.html
    note: Uninterruptible tasks are counted in load
  - title: "Linux kernel: PSI"
    url: https://docs.kernel.org/accounting/psi.html
    note: Pressure files for CPU, memory and I/O
---
Under pressure people check the thing they broke last time. A fixed first pass takes a minute and stops you spending an hour on the network while the disk is full.

The method behind the list is **USE**: for every resource, check utilisation (how busy), saturation (how much is queued) and errors. Resources include the ones in [limits you forget](/learn/linux/limits-you-forget), not only CPU, memory, disk and network.

```predict
q: A host has a load average of 30 on 8 cores. What can you conclude?
options: ["The CPU is overloaded", "Something is queued or waiting, not necessarily for CPU", "Exactly 30 processes are running"]
answer: 1
why: Linux includes tasks in uninterruptible sleep, usually waiting on I/O, in the figure.
```

## The pass

```bash
uptime                  # load: rising or falling?
dmesg -T | tail -30     # OOM kills, dropped packets, disk errors
vmstat 1 5              # run queue, swap, CPU split
mpstat -P ALL 1 3       # one busy core among idle ones?
pidstat 1 3             # which processes
iostat -xz 1 3          # await, queue depth
free -m                 # the available column
sar -n DEV 1 3          # network throughput
sar -n TCP,ETCP 1 3     # new connections, retransmits
top                     # cross-check
```

`mpstat`, `pidstat`, `iostat` and `sar` come from the sysstat package. Install it in your node image now. During an incident is a bad time to discover that the package mirror is unreachable.

## Reading vmstat

```text
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0      0 5249068  52656 2279408    0    0     0     4 4189 4940  1  1 99  0  0  0
```

| Column | Worry when |
|---|---|
| `r`, tasks wanting CPU | It stays above the core count |
| `b`, tasks blocked | It is not zero for long |
| `si`, `so`, swap in and out | Sustained |
| `wa`, idle while waiting for I/O | High, then check `iostat` |
| `st`, time taken by the hypervisor | Above a few percent |

The first line of `vmstat` is an average since boot. Read the later ones. `free` memory being low is normal, because Linux uses spare memory as cache. `available` is the number that matters.

## What the classic list misses

On a host running containers, a group can starve while the machine looks healthy. Add:

```bash
grep . /proc/pressure/*
cat "/sys/fs/cgroup/$SLICE/cpu.stat" "/sys/fs/cgroup/$SLICE/memory.events"
kubectl describe node "$NODE"    # conditions and events
kubectl get events --sort-by=.lastTimestamp
```

Throttling is invisible to `top`: the throttled process is simply not running.

## Then ask what changed

The pass tells you which resource is short. It does not say why. Check deploys, configuration, traffic, scheduled jobs and automatic updates around the start time. Write down what you saw before you change anything, because a restart removes most of it.

```size
small: Keep these commands in a one-page runbook on one server. That is your monitoring until you have better.
medium: Collect the same signals continuously with a node agent, so the first pass is a dashboard and the shell is for confirming.
large: Nobody logs into hosts by habit. Bake the tools into images and debug containers, and drain a sick node while you examine it.
```

## Where it catches you

Averages over a second still hide bursts inside it. A quota period is 100 ms, so a container can be throttled hard while every line above looks calm.

Inside a container several of these commands report the host. Run them on the node, or read the cgroup files.

## When to skip it

If a trace or an error message already names the failing dependency, follow it. The sweep is for when you do not know where to start.
