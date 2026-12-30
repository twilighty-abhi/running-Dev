---
title: A liveness probe that checks the database can restart your whole fleet
summary: Choose what each probe may look at, and set the timings so that a slow day does not become an outage.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [liveness, readiness, startup probe, health check, CrashLoopBackOff]
models: [trigger-or-loop, blast-radius]
check:
  - q: The database is slow for two minutes. Every pod's liveness probe queries it with a 1 second timeout. What follows?
    options: ["Pods leave the Service and return", "Containers restart across the fleet, then reconnect at once", "Nothing, liveness ignores timeouts", "Only the newest pod restarts"]
    answer: 1
    why: A liveness failure restarts the container. All replicas share the dependency, so all fail together, and the reconnects add load to the thing that was already slow.
  - q: An app needs up to 4 minutes to load before it can serve. What protects it from being killed during startup?
    options: ["A larger liveness timeout", "A startup probe with enough failures allowed", "Removing the readiness probe", "A lower restart backoff"]
    answer: 1
    why: Liveness and readiness wait until the startup probe succeeds, so liveness can stay quick afterwards.
  - q: A readiness probe fails on one pod of five. What happens to it?
    options: ["It is restarted in place", "It gets no Service traffic", "It is evicted from the node", "The Deployment replaces it"]
    answer: 1
    why: Readiness only controls endpoints. It is reversible, which is why it is the safer of the two.
sources:
  - title: "Kubernetes documentation: Liveness, readiness and startup probes"
    url: https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/
    note: What each probe does, defaults, the warning on cascading failures
  - title: "Kubernetes documentation: Pod lifecycle"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
    note: Restart backoff and its reset
---
Probes are how you let the cluster act on your app without asking you. One of the actions is to kill it. Write that probe as if it will run on every replica at the worst moment, because it will.

```predict
q: Ten pods share one database. Their liveness endpoint runs a query. The database pauses for 45 seconds. With default period and threshold, what happens?
options: ["The pods wait it out", "Every pod is removed from the Service only", "All ten are likely to be restarted", "One pod is restarted as a test"]
answer: 2
why: Defaults are a check every 10 seconds and three failures to act. A 45 second pause covers at least three checks on every pod, and nothing staggers them.
```

## Three probes, three powers

| Probe | On failure | May check |
|---|---|---|
| Startup | restarts, and holds back the other two | "have I finished starting?" |
| Readiness | removes the pod from Service endpoints | "can I serve now?" |
| Liveness | restarts the container | "am I stuck beyond recovery?" |

**Liveness** should test only the process: an endpoint that answers from memory, served by the same threads that do the work, so a deadlock is noticed. No database, no cache, no other service. A restart cannot repair someone else's machine.

**Readiness** may look outward, with care. If every pod fails readiness at once, the Service has no endpoints and users get connection errors, not your polite message. Check a dependency there only when this pod's failure is likely to be its own, or when an empty Service is truly better than a degraded answer.

```yaml
# In the container spec
startupProbe:
  httpGet: { path: /livez, port: 8080 }
  periodSeconds: 5
  failureThreshold: 60     # up to 300 s to start
livenessProbe:
  httpGet: { path: /livez, port: 8080 }
  periodSeconds: 10
  timeoutSeconds: 2
  failureThreshold: 6      # about 60 s of silence
readinessProbe:
  httpGet: { path: /readyz, port: 8080 }
  periodSeconds: 5
  failureThreshold: 3
```

The defaults are a 10 second period, a 1 second timeout and three failures. A garbage collection pause or a busy [CPU throttle](/learn/kubernetes/requests-limits-qos) can use up a 1 second timeout on a healthy process. Make liveness slower to act than readiness: stop sending traffic first, kill much later.

## Why restarts make it worse

A restarted container starts cold: empty caches, new connections, code not yet warm. If the cause was load, you have removed capacity and added work. The survivors take more traffic, slow down and fail their own probes. That is a loop that holds itself up after the trigger has gone, the same shape as [health checks that kill](/learn/designing-for-failure/health-checks-that-kill).

The kubelet slows repeated restarts: 10, 20, 40 seconds and so on, up to 300, reset after ten minutes of running well. This shows as `CrashLoopBackOff`. So a fleet that has been restarting for a while stays down for minutes after the dependency recovers.

```size
small: A readiness probe on a cheap endpoint. Add liveness only when you have seen the app hang without exiting. A crash already restarts it.
medium: Separate /livez and /readyz, startup probes for slow starters, and an alert on restart counts across a Deployment, not per pod.
large: Make probe settings part of review. Test what happens when each dependency is slow, and have a way to turn liveness off fleet wide in an emergency.
```

## Where it still bites

A probe handled by its own thread can answer happily while every worker is stuck. An `exec` probe starts a process each time, which is costly on a dense node. And timings copied between services fail on the one that starts slowly after a cache flush.

## When to ignore this, and skip liveness

If your process exits when it breaks, restart policy already covers you. No liveness probe is a safer default than a clever one. Watch for hangs, and add it when you can name the hang it catches.
