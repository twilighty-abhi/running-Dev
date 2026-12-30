---
title: A health check that tests the database can remove every server at once
summary: Decide what each check may remove, keep shared dependencies out of the fast ones, and cap how many can go.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: Envoy 1.x, Kubernetes 1.x
terms: [health check, deep health check, fail open, outlier detection]
models: [blast-radius, trigger-or-loop]
check:
  - q: Every app server's health check runs a query. The database stalls for 30 seconds. What can a load balancer that obeys the check do?
    options: ["Route around the database", "Mark all the servers unhealthy and send their traffic nowhere", "Retry the query on another database", "Nothing changes for users"]
    answer: 1
    why: The check fails on every server at once, because the thing it tests is shared. Pages that never needed the database go down too.
  - q: Which belongs in a load balancer's check?
    options: ["Whether the payment provider answers", "Whether the shared database answers", "Whether this server can write its disk", "Whether the search cluster is healthy"]
    answer: 2
    why: A fault that is definitely local is one that removing this server fixes. A shared fault is the same everywhere.
  - q: A server is broken and returns errors in 2 ms while healthy ones take 200 ms. With least-request balancing, what happens to it?
    options: ["It receives less traffic", "It receives more traffic than the others", "It receives the same share", "It is removed automatically"]
    answer: 1
    why: Failing fast means it has the fewest requests in progress, so it keeps winning. This is why a passive check on error rate matters.
sources:
  - title: "Amazon Builders' Library: Implementing health checks"
    url: https://builder.aws.com/content/3Ev53O39izHCtWLzp4XU6t8PC1O/implementing-health-checks
    note: Liveness, local, dependency and anomaly checks, fail open, rate limits
  - title: "Envoy: Panic threshold"
    url: https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/panic_threshold
    note: Ignoring health when too few hosts are healthy
  - title: "Envoy: Outlier detection"
    url: https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/outlier
    note: Passive ejection and the maximum ejection percentage
  - title: "AWS: Summary of the October 2025 us-east-1 disruption"
    url: https://aws.amazon.com/message/101925/
    note: Flapping health checks removing capacity and the velocity limit added
---
A health check is automation with permission to take servers away. Most teams write it as a diagnosis: check the database, the cache, the queue, and report honestly. Then one shared thing hiccups, every server reports honestly, and the load balancer removes all of them.

Ask one question of each check: if this fails, will removing this server help?

```predict
q: Twenty servers answer /healthz only if they can query the database. The database is unreachable for one minute. Some pages do not use it. What do those pages do?
options: ["Keep working, since they need no database", "Fail too, if the balancer obeys the check and has no safety net", "Work at half speed", "Are served from the health check cache"]
answer: 1
why: The check turned a soft dependency into a hard one for the whole server. Whether users see anything now depends on what the balancer does when nobody is healthy.
```

## Four kinds of check

- **Liveness:** the port answers. Says little, rarely lies.
- **Local:** disk writable, local proxy and app process alive. Faults here are this server's own.
- **Dependency:** can I reach the database or the API? Fails for everyone together.
- **Anomaly:** is this server unlike its peers in error rate or latency? Needs someone watching the whole fleet.

Amazon's teams tend to give load balancers only liveness and local checks. Dependency and anomaly checks go to a central system that rate limits what it removes and calls a person past a threshold.

```scene
caption: A check that queries the shared database fails on every server in the same second.
nodes:
  lb: { k: lb, at: [2, 8], n: Load balancer }
  a: { k: server, at: [7, 2], n: App 1, s: down, tag: "503" }
  b: { k: server, at: [7, 8], n: App 2, s: down, tag: "503" }
  c: { k: server, at: [7, 14], n: App 3, s: down, tag: "503" }
  db: { k: db, at: [12, 8], n: Database, s: slow }
links: [[lb, a, cut], [lb, b, cut], [lb, c, cut], [a, db, bad], [b, db, bad], [c, db, bad]]
```

## Safety nets, and their gaps

Some balancers **fail open**: if everything looks unhealthy, they ignore the checks. AWS Network and Application Load Balancers and Route 53 do. Envoy has a panic threshold: below 50% healthy hosts, by default, it balances across all of them.

Do not design around the net. If a slow database makes servers fail checks now and then, they flap in and out without ever crossing the threshold, and capacity shrinks and returns at random. AWS saw a version of this in October 2025: health checks on new machines alternated, load balancer capacity was removed and returned, and one fix was a limit on how fast capacity may be taken out.

## A shape that works

```yaml
# Kubernetes: restart only for a wedged process, take out of rotation only for local faults
livenessProbe:
  httpGet: { path: /livez, port: 8080 }
  periodSeconds: 10
  failureThreshold: 6
readinessProbe:
  httpGet: { path: /readyz, port: 8080 }
  periodSeconds: 5
  timeoutSeconds: 2
```

`/livez` returns 200 if the process can respond at all. `/readyz` adds startup finished, not shutting down, local disk fine. Neither calls another service. Database reachability goes to a metric and an alert. [Probes without self-harm](/learn/kubernetes/probes-without-self-harm) covers the Kubernetes side.

Overload is the other trap. A full server answers the check late, is removed, and its share moves to the rest. Reserve a few workers for checks, or exempt them from the [concurrency limit](/learn/designing-for-failure/load-shedding).

For the server that fails fast and wins more traffic, watch real responses. Envoy's outlier detection ejects a host on consecutive errors, and `max_ejection_percent`, 10% by default, caps how much it may remove.

```size
small: One check that says the process is up. Alert on the database separately. A lone server has nothing to fail over to, so removing it helps no one.
medium: Separate liveness and readiness, local checks only in both, error-rate alerts per server and a floor on healthy instances.
large: Central anomaly detection with a removal rate limit and a stop that pages a person, plus tests of what happens when every check fails together.
```

## Where it still bites

A purely local check will happily keep a server whose own connection pool to the database is broken. That is the price, and anomaly detection pays it. Background checks that set a flag keep probes fast, but if the thread dies, the flag stays green for ever, so give the flag an age.

## When to ignore this

Queue workers have no balancer in front. A worker that cannot reach the database should stop taking messages, which is a dependency check doing the right thing: the work waits instead of failing.
