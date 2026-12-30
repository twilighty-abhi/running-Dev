---
title: A container is a process with blinkers and a budget
summary: Debug any container as what it is, an ordinary Linux process with a restricted view, a resource limit and a short list of permissions.
level: recap
minutes: 8
verified: 2026-12-31
applies: Linux with cgroup v2
terms: [namespaces, cgroups, unshare, nsenter, seccomp, capabilities]
models: [find-the-constraint]
check:
  - q: A process inside a container runs free and sees 64 GB, but the container has a 512 MB memory limit. Why?
    options: ["The limit was not applied", "No namespace virtualises memory totals, so free reads the host's", "The runtime reserves 64 GB for every container", "free counts swap on all nodes"]
    answer: 1
    why: The limit lives in the cgroup, not in what /proc/meminfo reports. Read memory.max in the cgroup to see the budget the process really has.
  - q: A teammate says a container gives the same isolation as a virtual machine. What is the difference that matters most?
    options: ["Containers cannot have their own IP address", "Containers share the host kernel, so one kernel bug reaches all of them", "Virtual machines cannot be limited in CPU", "Containers cannot run as root"]
    answer: 1
    why: Namespaces and cgroups are features of one shared kernel. A virtual machine puts a second kernel and a hardware boundary in between.
  - q: You need to see the sockets of a container whose image has no shell and no ss. What works from the node?
    options: ["Restart it with a bigger image", "Read the image layers", "Enter only its network namespace with nsenter and run the host's ss", "Nothing, because the image has no tools"]
    answer: 2
    why: nsenter lets you pick which namespaces to join. Join the network one and keep the host filesystem, so the host's tools see the container's sockets.
sources:
  - title: "namespaces(7)"
    url: https://man7.org/linux/man-pages/man7/namespaces.7.html
    note: The namespace types and what each one isolates
  - title: "nsenter(1)"
    url: https://man7.org/linux/man-pages/man1/nsenter.1.html
    note: Joining selected namespaces of a running process
  - title: "Linux kernel: Control Group v2"
    url: https://docs.kernel.org/admin-guide/cgroup-v2.html
    note: The cgroup files that hold the limits
  - title: "Docker: Seccomp security profiles"
    url: https://docs.docker.com/engine/security/seccomp/
    note: The default profile and the system calls it denies
---
The kernel has no object called a container. It has processes, and you can start a process with a narrower view of the machine, a cap on what it may use and fewer things it may ask the kernel to do.

That sentence is practical. Anything you know about debugging a Linux process works on a container, from the node, even when the image holds no shell.

```predict
q: You start a container from an Ubuntu image on a node running a different distribution. How many kernels are now running on that machine?
options: ["One", "Two", "One per image layer"]
answer: 0
why: The image brings files, not a kernel. The process runs on the node's kernel, whatever distribution the image says it is.
```

## Build one by hand

`unshare` starts a program in new namespaces. This was run as root in a throwaway Ubuntu container, so it is a namespace inside a namespace, which works the same way.

```bash
unshare --fork --pid --mount-proc --uts --net \
  bash -c 'hostname demo; hostname; ps -ef; ip -br link'
```

```text
demo
UID          PID    PPID  C STIME TTY          TIME CMD
root           1       0  0 22:01 ?        00:00:00 bash -c hostname demo; ...
root           4       1  0 22:01 ?        00:00:00 ps -ef
lo               DOWN           00:00:00:00:00:00 <LOOPBACK>
```

The new process is PID 1 and sees no other processes. It changed the hostname without touching the outer one. Its network has a loopback device that is down and nothing that leads anywhere. (This kernel also lists a few unused tunnel devices, cut here.)

Three flags gave three kinds of blindness. The others you meet are mount (its own filesystem tree), IPC (shared memory and queues), user (its own user IDs), cgroup (its own view of the cgroup tree) and time (its own boot and monotonic clocks).

## See, use, ask

Sort every container question into one of three boxes.

| Question | Kernel feature | Where to look |
|---|---|---|
| What can it see? | Namespaces | `ls -l /proc/<pid>/ns` |
| What can it use? | cgroups | `/sys/fs/cgroup/...` |
| What may it ask for? | Capabilities, seccomp, AppArmor or SELinux | `/proc/<pid>/status` |

The budget is plain files. A container started with `docker run --cpus 0.5 --memory 256m --pids-limit 100` reads this from `/sys/fs/cgroup`:

```text
cpu.max:    50000 100000     # 50 ms of CPU in every 100 ms
memory.max: 268435456        # 256 MiB
pids.max:   100
```

In the same container `nproc` said 10 and `free -m` said 7934 MB. Those are the machine's numbers. A runtime that sizes its thread pool or heap from them will be wrong, and [CPU throttling](/learn/linux/cpu-throttling) is what that costs.

The permissions show up in `/proc/self/status`. A default Docker container reports `CapEff: 00000000a80425fb` and `Seccomp: 2`, which means a reduced set of root's powers and a system call filter. That filter is why `unshare --net` fails with `Operation not permitted` in a default container, and why the demonstration above needed `--privileged`. Treat `privileged: true` as a root shell on the node.

## Debug from outside

Find the process ID on the node, then join only the namespaces you need.

```bash
pid=$(pgrep -f 'http.server 8080' | head -1)
nsenter -t "$pid" -n ss -ltn    # the host's ss, the container's sockets
cat /proc/$pid/cgroup           # which cgroup holds its budget
ls /proc/$pid/root/             # the container's filesystem
```

`-n` joins the network namespace and nothing else, so you keep the node's tools. More on this in [debugging live systems](/learn/linux/debug-live-systems).

```size
small: One machine with Docker. Set a memory limit on every container so that one leak cannot take the others, and do not run anything privileged.
medium: Set requests and memory limits everywhere, run as non-root, keep the default seccomp profile, and make sure someone can get onto a node and use nsenter.
large: Treat isolation as a spectrum. Turn on user namespaces for pods, and put code you did not write on separate nodes or behind a sandbox with its own kernel.
```

## Where the model bites

The kernel is shared, so much is not namespaced: the page cache, the wall clock, kernel modules and many settings under `/proc/sys`. One container can fill a disk, exhaust the node's connection table or trip a kernel bug that every other container then meets.

A container is therefore a weak wall against hostile code. It is a good one against accidents. If you run other people's code, you need a virtual machine or a user-space kernel somewhere in the design. Runtimes plug those in through Kubernetes [RuntimeClass](https://kubernetes.io/docs/concepts/containers/runtime-class/).

## When to skip this

If you run on a platform that gives you no node access, you will never type `nsenter`. Keep the see, use and ask boxes and leave the commands for the day you run your own machines.
