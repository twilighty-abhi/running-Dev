---
title: Decide whether Redis is a cache or a database, then configure it that way
summary: Set persistence, memory limits and eviction on purpose, and know what a failover or cluster can lose.
level: operate
minutes: 9
verified: 2026-12-31
applies: Redis 8, Valkey 9
terms: [redis, valkey, rdb, aof, appendfsync, eviction, maxmemory, noeviction, hash slot, hot key, big key]
models: [replication-is-not-backup, chestertons-fence]
check:
  - q: A Redis instance holds sessions and a job queue with appendonly no and default snapshots. The process is killed. What can be lost?
    options: ["Nothing", "Up to one second", "Minutes of writes", "Only expired keys"]
    answer: 2
    why: Snapshots are periodic. Everything since the last one is gone.
  - q: A cache has no maxmemory set and keeps growing. What is the likely end?
    options: ["Old keys are evicted automatically", "The machine runs out of memory", "Writes slow down gently", "Redis switches to disk"]
    answer: 1
    why: With no limit there is nothing to trigger eviction. On 64-bit systems the default is no limit.
  - q: In Redis Cluster, a command using two keys fails with a cross-slot error. What fixes it?
    options: ["Add more replicas", "Give both keys the same hash tag", "Raise the node timeout", "Turn on AOF"]
    answer: 1
    why: Only the part in braces is hashed, so keys sharing a tag land in the same slot.
sources:
  - title: "Redis documentation: Persistence"
    url: https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/
    note: RDB and AOF, fsync policies and what each can lose
  - title: "Redis documentation: Key eviction"
    url: https://redis.io/docs/latest/develop/reference/eviction/
    note: maxmemory and the eviction policies
  - title: "Redis documentation: Scaling with Redis Cluster"
    url: https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
    note: Hash slots, hash tags and when acknowledged writes are lost
  - title: "Redis: Licenses"
    url: https://redis.io/legal/licenses/
    note: The three licence choices from Redis 8
  - title: "Valkey: Releases"
    url: https://valkey.io/download/releases/
    note: Current Valkey release lines
---
The same server is used to cache menu pages and to hold the only copy of a job queue. Those need opposite settings. Most trouble comes from running one with the settings of the other, often on one instance that does both.

```predict
q: You set maxmemory and change nothing else. The instance fills up. What happens to the next SET of a new key?
options: ["The least recently used key is evicted", "The write returns an error", "Redis uses swap"]
answer: 1
why: The default policy is noeviction. Right for a queue, surprising for a cache.
```

## As a cache

```ini
maxmemory 4gb
maxmemory-policy allkeys-lru
appendonly no
save ""
```

Evict the least recently used, keep nothing on disk. Set TTLs anyway. Plan for [starting empty](/learn/databases/replicas-caches-and-staleness).

## As a store you care about

```ini
appendonly yes
appendfsync everysec
maxmemory-policy noeviction
```

| Persistence | You can lose | Notes |
|---|---|---|
| RDB snapshots only | minutes | compact, quick to load, good to copy away |
| AOF, `everysec` | about a second | the default fsync policy when AOF is on |
| AOF, `always` | very little | much slower |

AOF is off by default. The documentation advises both AOF and snapshots if you want safety comparable to PostgreSQL. Copy snapshots off the machine: persistence on the same disk is not a backup.

Snapshots and log rewrites fork the process. On a large instance the fork can stall clients, and pages changed while the child runs use extra memory. Leave headroom above `maxmemory`.

## Replication, failover, cluster

Replication is asynchronous. The primary answers before replicas have the write, so a failover can lose acknowledged writes, with any persistence setting.

Redis Cluster splits keys over 16,384 hash slots. Commands touching several keys need them in one slot, which you arrange with a tag: `cart:{user42}` and `session:{user42}`. A primary cut off from the majority stops taking writes after the node timeout, and what it accepted before then is lost when a replica takes over.

## Redis or Valkey

Redis 7.2 and earlier were BSD licensed. From Redis 8 you choose among RSALv2, SSPLv1 and AGPLv3. Valkey is the BSD-licensed fork, with its own releases (9.x now). The two are growing apart, so test the commands you use before switching.

```size
small: One instance as a cache, with maxmemory and an eviction policy. Keep anything you cannot lose in your database.
medium: Separate instances for cache and for queues or sessions, a replica with automatic failover, and alerts on memory and evictions.
large: Cluster for size, client limits and timeouts, and a routine for finding big and hot keys.
```

## Where it still bites

Commands run largely one at a time, so one slow command delays everyone. `KEYS`, or deleting a set with millions of members using `DEL`, will do it. Use `SCAN` and `UNLINK`, and find offenders with `SLOWLOG GET`. A hot key lives on one shard, and adding shards does not split it.

## When to ignore this

A throwaway cache in development needs no tuning. And if the only reason for Redis is a queue of a few jobs a minute, use the database you already back up.
