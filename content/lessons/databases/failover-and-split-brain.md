---
title: The dangerous failover is the one where the old primary is alive
summary: Set up automatic failover with a consensus store, a lease and fencing, and decide which moves it may make alone.
level: expert
minutes: 11
verified: 2026-12-31
applies: PostgreSQL 18, Patroni 4 and 5
terms: [patroni, split brain, fencing, watchdog, dcs, etcd, lease, failover, pg_rewind, failsafe mode]
models: [blast-radius, make-it-visible]
check:
  - q: Two database servers lose sight of each other. Why can neither of them decide safely who is primary?
    options: ["Neither has the latest data", "Each cannot tell a dead peer from a broken network", "PostgreSQL does not support two servers", "Their clocks will differ"]
    answer: 1
    why: Silence looks the same in both cases. A third party with a majority rule, such as a three-node etcd cluster, breaks the tie.
  - q: Patroni has ttl 30, and the primary's virtual machine freezes for 60 seconds. What protects you from two primaries when it wakes?
    options: ["The new primary refuses its connections", "PostgreSQL notices the newer timeline", "A watchdog that resets the frozen machine", "The load balancer remembers the old one"]
    answer: 2
    why: A frozen agent cannot demote itself. The lease expires without it noticing. Only something outside the agent, such as a watchdog, can act.
  - q: Your failover settings allow promotion to a replica in another region. What should you check before keeping that?
    options: ["That the application works with a distant primary", "That both regions use the same disk type", "That the replica has more memory", "That DNS has a long TTL"]
    answer: 0
    why: GitHub's applications could not cope with a primary across the country. A promotion the application cannot live with is its own outage.
sources:
  - title: "Patroni documentation: Watchdog support"
    url: https://patroni.readthedocs.io/en/latest/watchdog.html
    note: Why fencing is needed and the default timing
  - title: "Patroni documentation: Dynamic configuration"
    url: https://patroni.readthedocs.io/en/latest/dynamic_configuration.html
    note: ttl, loop_wait, retry_timeout and the rule between them
  - title: "Patroni documentation: DCS failsafe mode"
    url: https://patroni.readthedocs.io/en/latest/dcs_failsafe_mode.html
    note: What happens when the configuration store is unavailable
  - title: "GitHub Blog: October 21 post-incident analysis"
    url: https://github.blog/news-insights/company-news/oct21-post-incident-analysis/
    note: Cross-region promotion and divergent writes
  - title: "Cloudflare: A Byzantine failure in the real world"
    url: https://blog.cloudflare.com/a-byzantine-failure-in-the-real-world/
    note: A half-failed switch, an unstable etcd and unwanted promotions
---
A primary that has burnt to the ground is easy: promote a replica. The hard case is a primary that is slow, frozen or cut off, and still accepting writes from somebody. Promote then, and you have two databases that each believe they are the only one. Merging them is manual work, row by row, if it can be done at all.

PostgreSQL has no automatic failover built in. The usual addition is Patroni.

```predict
q: A primary stops answering health checks for 20 seconds and then recovers. Your failover timeout is 10 seconds. What did the automation buy you?
options: ["Ten seconds less downtime", "A failover and a rebuild you did not need", "Nothing, promotion would not start"]
answer: 1
why: It would have come back by itself. You paid for a promotion, lost any unreplicated writes, and now have an old primary to repair.
```

## The parts

- **An agent** (Patroni) beside each PostgreSQL.
- **A consensus store**, usually etcd with three or five members. Losing sight of a peer proves nothing, so a majority decides.
- **A lease**: a leader key with a time to live. Only its holder may be primary. It must keep renewing.
- **A way in** that follows the leader, such as HAProxy checking Patroni's API, or a Kubernetes Service.

```yaml
# patronictl edit-config
ttl: 30                        # the lease, in seconds (default)
loop_wait: 10                  # how often the agent checks and renews
retry_timeout: 10              # patience with the store and PostgreSQL
maximum_lag_on_failover: 1048576   # bytes a candidate may be behind
```

Keep `loop_wait + 2 x retry_timeout <= ttl`. A shorter `ttl` recovers faster and fails over on smaller hiccups. Note also `primary_start_timeout`, 300 seconds by default: Patroni gives a crashed primary that long to restart before failing over. Set it from your RTO and your appetite for lost writes.

## A lease is not a lock

A lease expires whether or not its holder knows. If the primary's virtual machine is paused, the agent cannot demote anything, and when it wakes it may accept writes for a moment with a lease it no longer holds.

**Fencing** makes sure the old primary cannot write. Patroni can arm the Linux watchdog: if the agent stops feeding it, the machine resets. By default it fires 5 seconds before the lease expires. With `safety_margin: -1` it fires at half the `ttl`, which the documentation recommends when you need the guarantee in all cases.

Set it with `mode: required` if a server that cannot be fenced must not lead.

## After the promotion

The old primary has a history the new one does not. It cannot simply rejoin. `pg_rewind` winds it back to where they parted, discarding its extra writes, and needs `wal_log_hints` or data checksums (on by default for new PostgreSQL 18 clusters). Copy those writes out first if they matter. Otherwise, rebuild it from a backup.

Until it is back, you have one server fewer. **Failover spends redundancy.** In [Cloudflare's 2020 incident](https://blog.cloudflare.com/a-byzantine-failure-in-the-real-world/), a half-failed switch made etcd unstable and databases were promoted without data loss, but a defect forced all replicas to be rebuilt, and one busy database was overloaded without them.

## Decide the moves in advance

[GitHub's 43 second network cut](/replays/github-october-2018) ended in 24 hours of degraded service because the tool was allowed to promote across the country, and did. A common rule: automatic inside a region, a human decision across regions.

```size
small: No automatic failover. A managed database, or one server with a tested restore. A cluster you do not understand fails in ways you have never seen.
medium: Use your provider's multi-zone failover, or Patroni with three etcd members in three zones. Rehearse it each quarter and time it.
large: Automatic within a region with fencing, written promotion rules per data store, pooled connections that follow the leader, and drills that partition the network.
```

## Where it still bites

The store is now part of your database's availability. If Patroni cannot update the leader key, it demotes the primary to read-only, because from one node a partition and a store outage look alike. Failsafe mode (`failsafe_mode: true`) lets it stay primary only while it can reach every other member directly.

Clients are the other trap. A promotion that takes 20 seconds is no use if connection pools hold dead connections for ten minutes.

## When to ignore this

If your RTO is an hour, a person following a tested runbook beats automation. Try both timings in [the failover lab](/labs/failover), then walk through [a failover step by step](/stories/a-failover).
