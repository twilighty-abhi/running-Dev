---
title: If your database needs the cache, the cache is part of your database
summary: Scale reads with replicas and caches without showing users their own change missing, and survive starting cold.
level: design
minutes: 11
verified: 2026-12-31
applies: PostgreSQL 18, with a note on 19
terms: [read replica, replication lag, read your writes, cache stampede, cache invalidation, ttl, cold cache, hit rate]
models: [trigger-or-loop, queues-explode]
check:
  - q: A user saves their address, the next page reads from a replica and shows the old one. What is the smallest fix?
    options: ["Make all replication synchronous", "Send that user's reads to the primary for a few seconds", "Add more replicas", "Cache the page for longer"]
    answer: 1
    why: Only the writer needs to see the write at once. Routing them to the primary briefly costs far less than slowing every commit.
  - q: Your hit rate falls from 99% to 95%. What happens to database reads?
    options: ["They rise by 4%", "They double", "They rise about five times", "They are unchanged"]
    answer: 2
    why: Misses go from 1% to 5% of requests. The database sees the misses, not the hits.
  - q: A popular key expires and 2,000 requests miss it at once. Which change helps most?
    options: ["A longer database timeout", "Let one request refill it", "More client retries", "A bigger app server"]
    answer: 1
    why: The work is identical. Doing it once removes the spike. Longer timeouts and retries keep the load on.
sources:
  - title: "PostgreSQL documentation: Hot standby"
    url: https://www.postgresql.org/docs/current/hot-standby.html
    note: Query conflicts on standbys and the delay setting
  - title: "PostgreSQL 19 release announcement"
    url: https://www.postgresql.org/about/news/postgresql-19-released-3449/
    note: WAIT FOR LSN for reading your own writes
  - title: "Slack: Slack's incident on 2-22-22"
    url: https://slack.engineering/slacks-incident-on-2-22-22/
    note: A cold cache, a scatter query and how they recovered
  - title: "Amazon Builders' Library: Caching challenges and strategies"
    url: https://builder.aws.com/content/3K9TeXp6strMiJ4vhakpRD7BQWO/caching-challenges-and-strategies
    note: Dependence on a cache and its two modes of behaviour
  - title: "OpenAI: Scaling PostgreSQL"
    url: https://openai.com/index/scaling-postgresql/
    note: One reader fills a missed key; many read replicas
---
Replicas and caches are copies, and every copy is behind. That is fine for a menu and wrong for a bank balance. The design work is deciding which reads may be stale, and by how much.

The second job is harder to see. Once a cache absorbs 99 of every 100 reads, your database is sized for one. Empty the cache and it receives a hundred times its usual read load.

```predict
q: Your app reads 5,000 times a second with a 96% hit rate. The cache restarts empty. What is the database asked to do?
options: ["About 200 reads a second, as before", "About 1,000", "About 5,000, 25 times normal"]
answer: 2
why: At 96% the database saw 200 a second. With nothing cached it sees all 5,000.
```

## Replicas: cheap reads, late reads

A replica takes read load off the primary and does nothing for writes. Lag is usually small and occasionally large, so design for large.

The bug users report is "I saved it and it is gone". Three ways to give people their own writes:

1. After a write, send that session's reads to the primary for a few seconds. Simple, and right for most apps.
2. Remember the primary's log position at commit and read from a replica only once it has replayed it. PostgreSQL 19 adds `WAIT FOR LSN` for this.
3. `synchronous_commit = remote_apply` for the few writes that need it. Every such commit waits for the replica.

Long queries on a replica can be cancelled with "conflict with recovery", because replaying the log cannot wait for ever. It waits 30 seconds by default (`max_standby_streaming_delay`). Give reporting its own replica with a longer delay, and keep the failover candidate strict.

Replicas have a ceiling: the primary sends its log to each one. OpenAI runs nearly 50 and is testing replicas that feed other replicas.

## Caches: invalidation

The usual pattern is read the cache, on a miss read the database and store the result, and on a write **delete** the key. Deleting beats updating, because two concurrent updates can land in the wrong order and leave the older value.

Deleting still has a race: a slow reader can store what it read before your write. So always set a TTL as a backstop, and add random jitter so that keys created together do not expire together.

## Stampedes

One popular key expires and every request misses at once. Fixes, cheapest first:

- Let one request per key fill it, with a short lock. The others wait for the answer. OpenAI describes doing exactly this.
- Keep a soft expiry and a hard one. After the soft one, serve the old value while one request refreshes it.
- Cache "not found" too, briefly.

The nastier case is a loop. Queries time out, a timed-out query stores nothing, so the next request asks again. Removing the trigger does not help. In [Slack's 2022 outage](https://slack.engineering/slacks-incident-on-2-22-22/), cache hosts were emptied during an upgrade, one query had to ask every database shard on a miss, and recovery needed them to limit incoming clients, change that query and let traffic back gradually.

Run that yourself in [the menu will not load](/incident/cold-cache).

```size
small: No cache. An index and a fast query serve far more than people expect. A cache adds a second copy that can be wrong.
medium: Cache the few expensive, popular reads. Delete on write, TTL with jitter, and one filler per key. Add a replica for reports.
large: Test starting cold. Limit what may reach the database when hit rate drops, keep spare capacity, and watch hit rate as a paging signal.
```

## Where it still bites

A cache survives your tests and fails your restart. Ask whether the system can start from empty at peak. If it cannot, you need a warm-up, a way to admit traffic slowly, and care with anything that restarts cache machines.

And replicas used for reads are not spare capacity for failover. After a promotion, one of them is gone.

## When to skip it

If the database is at 20% and queries are fast, add nothing. If answers must be exact, such as taking money or the last item in stock, read the primary and lock the row.
