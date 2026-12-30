---
title: A CPU profile cannot see the time your service spends waiting
summary: Choose between on-CPU profiling, off-CPU analysis and eBPF tracing, read a flame graph, and keep the measurement from causing its own incident.
level: expert
minutes: 10
verified: 2026-12-31
applies: bpftrace 0.20, Linux 7.0
terms: [flame graph, profiling, off-CPU, eBPF, bpftrace, perf, strace, verifier, run queue latency]
models: [make-it-visible, find-the-constraint]
check:
  - q: A request takes 800 ms and the CPU profile accounts for 30 ms of work. Where is the rest?
    options: ["In the profiler's error", "Waiting, on I/O, locks, timers or the run queue", "In the kernel, which cannot be profiled", "In garbage that was collected"]
    answer: 1
    why: On-CPU profiles sample only running code. Blocked time needs off-CPU analysis or tracing.
  - q: In a flame graph, what does the horizontal axis show?
    options: ["Elapsed time, running from left to right", "The share of samples, with frames sorted by name", "Call depth", "Thread IDs"]
    answer: 1
    why: Width is how often a frame appeared in samples. Left to right order is alphabetical, so it says nothing about sequence.
  - q: Why is strace a poor first tool on a busy production process?
    options: ["It needs the kernel rebuilt with debugging on", "It stops the process around every system call and can slow it enormously", "It only shows file operations", "It cannot attach to a running process"]
    answer: 1
    why: strace uses ptrace. On a syscall-heavy process the slowdown can be large enough to trigger failovers.
sources:
  - title: "Brendan Gregg: Flame graphs"
    url: https://www.brendangregg.com/flamegraphs.html
    note: How to read the axes
  - title: "Brendan Gregg: Off-CPU analysis"
    url: https://www.brendangregg.com/offcpuanalysis.html
    note: Measuring blocked time and its overhead
  - title: "Brendan Gregg: strace, wow much syscall"
    url: https://www.brendangregg.com/blog/2014-05-11/strace-wow-much-syscall.html
    note: The cost of ptrace, including a 442 times worst case
  - title: "eBPF docs: Verifier"
    url: https://docs.ebpf.io/linux/concepts/verifier/
    note: What is checked before a program may load
---
A CPU profile answers one question: where do the cycles go. Most slow requests are not burning cycles. They are waiting, and a profile of running code cannot show that.

```predict
q: Twenty busy loops run on a 10 CPU machine. A tool records how long each task waits between becoming runnable and running. What shape do you expect?
options: ["Every wait under a microsecond", "Mostly microseconds, with a separate group around a millisecond or more", "Nearly every wait close to one full second"]
answer: 1
why: Most wakeups find a free CPU. Once there are more runnable tasks than CPUs, some wait for a turn.
```

## Pick by symptom

| Symptom | Tool |
|---|---|
| CPU is high | A sampling profiler, drawn as a flame graph |
| Latency is high, CPU is not | Off-CPU analysis, or request tracing |
| Occasional stalls | Histograms from eBPF tools |
| "What is it even doing?" | `perf trace` or a bpftrace one-liner |

## Flame graphs

Each box is a function. The boxes under it are its callers. **Width** is the share of samples that included it. The horizontal order is alphabetical, not time. Look for wide plateaus at the top: that is code running on the CPU.

```bash
perf record -F 99 -g -p <pid> -- sleep 30
perf script | stackcollapse-perf.pl | flamegraph.pl > cpu.svg
```

The two scripts come from Gregg's FlameGraph repository. Sampling at 99 Hz costs little. It needs symbols and a way to walk the stack. Missing frame pointers or JIT symbols produce graphs full of unknowns, so fix that in the build before you need it.

## eBPF

eBPF loads small programs into the kernel and runs them on events: system calls, scheduler switches, network hooks. A verifier rejects any program that might not terminate or might read memory it should not, so it runs at native speed. Loading needs privilege.

This one-liner prints every program started on the machine, which catches the shell script that runs a hundred times a minute:

```bash
bpftrace -e 'tracepoint:syscalls:sys_enter_execve {
  printf("%s -> %s\n", comm, str(args->filename)); }'
```

```text
containerd -> /usr/bin/unpigz
bash -> /bin/ls
initd -> /sbin/fstrim
```

And this one measures **run queue latency**, the delay between being ready to run and running:

```bash
bpftrace -e 'tracepoint:sched:sched_wakeup { @q[args->pid] = nsecs; }
  tracepoint:sched:sched_switch /@q[args->next_pid]/ {
    @usecs = hist((nsecs - @q[args->next_pid]) / 1000);
    delete(@q[args->next_pid]); }'
```

With twenty busy loops on 10 CPUs, most waits were under 16 µs, and a second hump of about 1,200 sat between 512 µs and 1 ms. An average would have hidden it.

## Off-CPU

Off-CPU analysis records where threads block and for how long, with their stacks. It finds locks, slow disks and pools that are too small. Scheduler events can be very frequent, so trace one process, for a short time, and test the cost first.

## The cost of looking

`strace` uses `ptrace` and stops the target twice for every system call. In Gregg's worst case a command ran 442 times slower. Do not attach it to the only healthy replica. Prefer a sampling profiler or an eBPF tool, and profile one instance that you have taken out of rotation when you can.

```size
small: Use your runtime's own profiler. It is enough, and it needs no privileges on the node.
medium: Keep a debug image with perf and bpftrace, and practise on a test host so that symbols work.
large: Consider continuous profiling across the fleet, so that last week's profile is there to compare with today's. Treat who may load eBPF as a security decision.
```

## Where it breaks

eBPF tools depend on the kernel. A tracepoint or field can differ between versions, and managed nodes may forbid loading at all.

Overhead is per event. A tiny program on a hook that fires millions of times a second is not free.

## When to skip it

If a trace already shows the request waiting 700 ms on one query, you do not need a kernel tool. Read the query plan.
