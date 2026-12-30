---
title: A deploy drops requests because two things happen at once
summary: Make a service stop without errors by handling the signal as PID 1 and by covering the time traffic keeps arriving after shutdown starts.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [PID 1, SIGTERM, SIGKILL, zombie, preStop, drain, terminationGracePeriodSeconds, exit code 137, exit code 143]
models: [follow-one-request]
check:
  - q: A service with no SIGTERM handler runs as PID 1 in a container. What happens when the runtime sends SIGTERM?
    options: ["It exits with 143", "Nothing, until SIGKILL ends it", "It exits cleanly with 0", "The kernel restarts it"]
    answer: 1
    why: The kernel does not apply a default action to the init process of a PID namespace. With no handler, the signal has no effect.
  - q: A pod has a 30 second grace period, a preStop sleep of 25 seconds and requests that take up to 10 seconds. What goes wrong?
    options: ["The sleep is skipped", "Only 5 seconds remain to drain, so long requests are cut off", "The grace period restarts after preStop", "Nothing"]
    answer: 1
    why: preStop time is inside the grace period. 30 minus 25 leaves 5 seconds after SIGTERM before SIGKILL.
  - q: A container exits with code 137. What do you know?
    options: ["It ran out of memory", "It was killed by SIGKILL, for a reason you still have to find", "It handled SIGTERM", "Its health check failed three times"]
    answer: 1
    why: 137 is 128 plus signal 9. An OOM kill does that, and so does a grace period running out.
sources:
  - title: "pid_namespaces(7)"
    url: https://man7.org/linux/man-pages/man7/pid_namespaces.7.html
    note: Signal rules for the init process and re-parenting
  - title: "Kubernetes: Pod termination"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/
    note: preStop, TERM, endpoint removal at the same time, KILL, 30 second default
  - title: "Kubernetes: Container lifecycle hooks"
    url: https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/
    note: The sleep action, and hook time counting inside the grace period
  - title: "tini: README"
    url: https://github.com/krallin/tini
    note: Signal forwarding and reaping
---
A clean shutdown needs two things that are often both missing: the process must hear the signal, and it must keep serving while the rest of the system learns it is leaving.

```predict
q: A container runs sleep 600 as PID 1. You run docker stop with a 10 second timeout. How long does it take?
options: ["Almost nothing", "About 10 seconds", "About 600 seconds"]
answer: 1
why: sleep installs no handler, so as PID 1 it ignores SIGTERM. Docker waits the full timeout and then sends SIGKILL.
```

## PID 1 has different rules

Inside its PID namespace, the first process receives only the signals it has installed a handler for. The usual default, die on SIGTERM, does not apply. SIGKILL from outside still works.

Three runs, each stopped with `docker stop -t 10`:

| What ran | Time to stop | Exit code |
|---|---|---|
| `sleep 600` as PID 1 | 10.16 s | 137 |
| The same with `--init` | 0.06 s | 143 |
| A shell with a `trap` for TERM | 0.23 s | 0 |

The exit code is 128 plus the signal: 143 is SIGTERM, 137 is SIGKILL.

PID 1 also inherits orphans and must collect their exit status, or they stay as zombies. A program that was never written to do this leaves entries like `[python3] <defunct>`, and each one holds a process ID. If your container starts child processes, run a small init such as `tini`, or `docker run --init`.

## The race

When a pod is deleted, two things start at the same time.

1. The kubelet runs `preStop`, then sends SIGTERM to PID 1 in each container.
2. The control plane marks the pod as terminating in its EndpointSlices, and every proxy, ingress and load balancer updates on its own schedule.

Nothing makes the second finish before the first. A server that closes its listener the moment it gets SIGTERM will refuse connections from routers that have not heard yet. Those are the few errors at every deploy.

```scene
caption: The kubelet tells the pod to stop while the proxies are still sending it requests.
nodes:
  client: { k: people, at: [1, 6], n: Requests }
  proxy: { k: lb, at: [5, 6], n: Proxy, tag: old list }
  pod: { k: pod, at: [10, 6], n: Old pod, s: hot, tag: shutting down }
  kubelet: { k: control, at: [10, 0.5], n: Kubelet }
links: [[client, proxy], [proxy, pod, bad], [kubelet, pod]]
```

## The sequence that works

Sleep, then stop accepting, then finish, then exit.

```yaml
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: api
      image: registry.example.com/api:1.4.2
      lifecycle:
        preStop:
          sleep: { seconds: 10 }
```

The `sleep` action is run by the kubelet, so it works in an image with no shell. During it the pod serves normally while the routers drop it. Then on SIGTERM the application closes its listener, finishes requests in flight, tells keep-alive clients to close (`Connection: close`, or GOAWAY on HTTP/2) and exits.

Add up the budget: 10 s sleep, plus your longest request, say 25 s, plus a few seconds to close database pools, fits inside 45. The `preStop` time counts against the grace period. When it runs out, everything left gets SIGKILL.

Ten seconds is a starting point, not a measurement. How long your routers take depends on them. Watch for requests that still arrive after the sleep ends, and see [requests lost on every deploy](/incidents/requests-lost-on-deploy).

```size
small: Handle SIGTERM and use the exec form. With one server, a few dropped requests at a quiet hour may be acceptable, so decide that on purpose.
medium: Add the preStop sleep and a grace period that fits it, then run a load test through a rolling update and count errors.
large: Make drain behaviour part of the service template, and set load balancer deregistration delays to match. Count terminations that end in SIGKILL.
```

## Where it still fails

Long work does not fit in a grace period. A 20 minute job should checkpoint and resume, or hand the message back to its queue.

Connections that never end, such as WebSockets and database sessions, need the client to reconnect well. No server setting fixes a client that treats a closed connection as a fatal error.

A node that loses power runs none of this. Clients still need retries for requests that are safe to repeat.

## When to skip the sleep

A worker that pulls from a queue receives no routed traffic, so there is nothing to wait for. Stop pulling on SIGTERM, finish the current message and exit.
