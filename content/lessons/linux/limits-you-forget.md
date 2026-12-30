---
title: The limit that takes you down is one you never set
summary: Recognise exhaustion of file descriptors, processes, inodes, watches, connection tracking and ports from their error messages, and watch each before it fills.
level: diagnose
minutes: 9
verified: 2026-12-31
terms: [file descriptor, inode, inotify, conntrack, ephemeral port, TIME_WAIT, EMFILE, accept queue]
models: [find-the-constraint, queues-explode]
check:
  - q: Writes fail with No space left on device, and df -h shows 60% free. What do you check next?
    options: ["The memory limit", "Inodes, with df -i", "The network MTU", "CPU throttling"]
    answer: 1
    why: A filesystem can run out of inodes, the records for files, while bytes remain. Millions of tiny files do it.
  - q: A client makes a new connection per request to one server address and port, and closes each one. At what order of rate do ephemeral ports run out on default Linux settings?
    options: ["About 5 a second", "About 470 a second", "About 28,000 a second", "About a million a second"]
    answer: 1
    why: There are 28,232 ports and each closed connection holds one for about 60 seconds, so 28,232 / 60 is about 470.
  - q: df says the disk is full, du finds only half of it. What is a likely cause?
    options: ["A deleted file that a process still holds open", "Inode exhaustion", "A time zone set wrongly on the host", "The page cache"]
    answer: 0
    why: The name is gone, so du cannot see it, but the blocks stay until the last descriptor closes. lsof +L1 lists them.
sources:
  - title: "Cloudflare: Conntrack tales"
    url: https://blog.cloudflare.com/conntrack-tales-one-thousand-and-one-flows/
    note: A full connection table drops packets that would create new flows
  - title: "Cloudflare: How to stop running out of ephemeral ports"
    url: https://blog.cloudflare.com/how-to-stop-running-out-of-ephemeral-ports-and-start-to-love-long-lived-connections/
    note: The 28,232 port range and EADDRNOTAVAIL
  - title: "kind: Known issues"
    url: https://kind.sigs.k8s.io/docs/user/known-issues/
    note: inotify exhaustion appearing as too many open files
  - title: "Kubernetes: Process ID limits and reservations"
    url: https://kubernetes.io/docs/concepts/policy/pid-limiting/
    note: podPidsLimit and PID exhaustion on nodes
  - title: "AWS: Summary of the Kinesis event, November 2020"
    url: https://aws.amazon.com/message/11201/
    note: An operating system thread limit as the root cause
  - title: "Linux source: include/net/tcp.h"
    url: https://github.com/torvalds/linux/blob/master/include/net/tcp.h
    note: TIME_WAIT lasts about 60 seconds
---
CPU and memory have dashboards. The outages that look mysterious come from the other tables with a fixed size, where the machine has plenty of everything and still says no.

```predict
q: A server calls socket.listen(2) and then never accepts. Six clients connect. What do the clients beyond the queue see?
options: ["Connection refused at once", "Silence, because their SYNs are dropped and retried", "A connection reset after one second"]
answer: 1
why: Linux drops the SYN when the accept queue is full. The client keeps retrying, so you see slow connects rather than clear errors.
```

In that test `ss -ltn` showed `Recv-Q 3` against `Send-Q 2` on the listener, three clients sat in `SYN-SENT`, and `nstat` counted `TcpExtListenDrops 6`.

## The tables

| Runs out | What the error looks like | Where to look |
|---|---|---|
| File descriptors | `Too many open files` | `/proc/<pid>/limits`, `ls /proc/<pid>/fd` |
| Processes and threads | `fork: Resource temporarily unavailable` | `pids.current`, `pids.events` |
| Inodes | `No space left on device`, with bytes free | `df -i` |
| Deleted open files | `df` and `du` disagree | `lsof +L1` |
| inotify watches | Log tailers and file watchers fail, sometimes as "too many open files" | `fs.inotify.*` |
| Connection tracking | New connections hang, old ones work | `dmesg`, `nf_conntrack_count` against `nf_conntrack_max` |
| Ephemeral ports | `Cannot assign requested address` | `ss -tan state time-wait` |
| Accept queue | Slow or timed-out connects | `ss -ltn`, `nstat` |

Small tests make the messages memorable. With `--ulimit nofile=64:64`, a program opened 61 files and failed with `Errno 24`: the other three were input and output. A tmpfs with 100 inodes refused the hundredth file while `df -h` showed 0% used.

## Ports, with arithmetic

The default range is 32768 to 60999: 28,232 ports. The side that closes a connection first keeps it in TIME_WAIT for about 60 seconds. Towards one destination address and port, that allows about 470 new connections a second before `EADDRNOTAVAIL`.

The fix is to reuse connections: a pool, keep-alive, HTTP/2. A wider range and more source addresses buy a little time. Load balancers and NAT gateways have the same arithmetic with their own numbers.

## Connection tracking

The kernel remembers each flow that passes NAT or a stateful firewall. When the table is full, packets that would start a new flow are dropped. No firewall rule names them, so people search the rules and find nothing. `dmesg` says `table full, dropping packet`.

Kubernetes nodes use this table heavily, because Service addresses are translated by NAT. Short-lived connections and UDP lookups fill it.

## Threads at fleet scale

In November 2020 AWS added capacity to Kinesis. Each front-end server kept a thread for every other server, so the addition pushed all of them past the operating system's thread limit, and they could no longer build their routing maps. Count what grows with the size of the fleet.

```size
small: Set a file descriptor limit in the service unit, rotate logs, and alert on disk space and inodes.
medium: Collect descriptor, PID, inode and conntrack usage as percentages and alert at about 80%. Set podPidsLimit so one pod cannot take the node's PIDs.
large: Load test connection churn, not only request rate. Size node sysctls on purpose in the node image, and review anything that holds a thread or connection per peer.
```

## The trap

Raising a limit feels like a fix. If something leaks descriptors or opens a connection per request, a limit ten times higher postpones the same outage to a busier day. Raise it to stop the bleeding, then ask why the number grows.

Some of these limits are not per container. inotify and the connection table are shared by the node, so one workload spends what another needs.

## When to ignore it

Do not tune sysctls because a guide on the internet listed forty of them. Change one when a counter shows that table filling.
