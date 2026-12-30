---
title: A replica you forgot can stop your primary
summary: Choose physical or logical replication, watch lag in bytes and in time, and cap what a slot may keep.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18
terms: [replication slot, logical replication, physical replication, replication lag, max_slot_wal_keep_size, pg_wal full]
models: [make-it-visible, find-the-constraint]
check:
  - q: The pg_wal directory is growing and table sizes are flat. A reporting replica was switched off last week. What do you check first?
    options: ["The autovacuum settings for large tables", "The size of shared_buffers on the primary", "Replication slots and what each retains", "The number of open client connections"]
    answer: 2
    why: A slot keeps WAL until its consumer reads it. A consumer that is gone never will. A failing archive command is the other common cause.
  - q: You set max_slot_wal_keep_size to 50 GB and a standby falls 80 GB behind. What happens?
    options: ["The primary pauses writes until it catches up", "The slot is invalidated at a checkpoint and the log may be removed", "The log keeps growing and a warning is printed", "The standby is promoted automatically"]
    answer: 1
    why: The cap protects the primary at the standby's expense. That standby must be rebuilt, or fed from the archive.
  - q: Why can logical replication help with a major version upgrade when physical replication cannot?
    options: ["It is faster", "It sends row changes rather than disk bytes", "It copies the schema changes too", "It needs no slot"]
    answer: 1
    why: Physical replication requires the same major version. Logical replication sends rows, so publisher and subscriber can differ. It does not copy schema changes.
sources:
  - title: "PostgreSQL documentation: Log-shipping standby servers"
    url: https://www.postgresql.org/docs/current/warm-standby.html
    note: Streaming replication and slots
  - title: "PostgreSQL documentation: Replication settings"
    url: https://www.postgresql.org/docs/current/runtime-config-replication.html
    note: max_slot_wal_keep_size, idle_replication_slot_timeout and their defaults
  - title: "PostgreSQL documentation: Continuous archiving"
    url: https://www.postgresql.org/docs/current/continuous-archiving.html
    note: A full pg_wal file system causes a PANIC shutdown
  - title: "PostgreSQL documentation: Logical replication restrictions"
    url: https://www.postgresql.org/docs/current/logical-replication-restrictions.html
    note: What logical replication does not carry
  - title: "Gunnar Morling: The insatiable Postgres replication slot"
    url: https://morling.dev/blog/insatiable-postgres-replication-slot
    note: How a slot on a quiet database keeps growing, and the heartbeat fix
---
A replication slot is a promise: the primary will keep every log record until this consumer has read it. It is a good promise until the consumer disappears. Then the log grows until the disk is full, PostgreSQL shuts itself down, and a server nobody was using has stopped the one everybody was.

```predict
q: A standby with a slot has been switched off for a week. Default settings. How much WAL will the primary keep for it?
options: ["Up to max_wal_size, 1 GB", "Up to 64 MB", "All of it, with no limit", "One day of it"]
answer: 2
why: max_slot_wal_keep_size defaults to -1, unlimited. max_wal_size is a target for checkpoints and does not restrain slots.
```

## Two kinds of copy

| | Physical (streaming) | Logical |
|---|---|---|
| Sends | the WAL bytes | row changes, per table |
| Copy is | the whole cluster, identical | the tables you publish |
| Across major versions | no | yes |
| Schema changes | arrive with everything else | you apply them yourself |
| Use it for | failover, read replicas | upgrades, feeding other systems |

Logical replication also leaves out sequence positions on older publishers and does not carry large objects. Tables need a primary key or another replica identity for updates and deletes. PostgreSQL 19 adds publication of sequence values.

If a logical consumer must survive failover, create the subscription with `failover = true`, turn on `sync_replication_slots` on the standby, and check that the slot is there **before** you promote.

## Lag is two numbers

Bytes tell you what you would lose. Time tells your users how stale a read is.

```sql
SELECT application_name, state, sync_state,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)) AS behind,
       write_lag, flush_lag, replay_lag
FROM pg_stat_replication;
```

This view lists only connected standbys. The dangerous one is the one that is missing from it, so look at the slots too:

```sql
SELECT slot_name, active, wal_status,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
FROM pg_replication_slots;
```

In a test on PostgreSQL 18, a slot with no consumer retained 102 MB after inserting 100,000 rows of 1 KB. With `max_slot_wal_keep_size` then set to 64 MB, more inserts and a checkpoint left it `wal_status = lost`, with `invalidation_reason = wal_removed`.

## The arithmetic of a dead slot

`hours until full = free disk / WAL written per hour`

At 20 MB/s of WAL, an hour produces 72 GB. With 200 GB free you have under three hours, which may not last until morning. Measure your rate at peak and alert on time remaining, not on percentage used.

Cap it, and choose the cap from the longest standby outage you want to ride out:

```ini
max_slot_wal_keep_size = 150GB          # about 2 hours at 20 MB/s
idle_replication_slot_timeout = 24h     # PostgreSQL 18, off by default
```

Now a dead consumer costs you that consumer. Try the failure yourself in [the disk that keeps filling](/incident/wal-disk). Never delete files from `pg_wal` by hand. The database needs them and may not start again.

```size
small: One primary and no slots you did not create on purpose. If a tool creates one, such as change data capture, monitor it from the first day.
medium: A streaming standby with a slot, a WAL archive as its second source, a cap on retained WAL, and alerts on lag and on inactive slots.
large: Treat slots as inventory with owners. Alert on hours until the disk fills, and use cascading standbys when the primary spends too much on sending WAL.
```

## Where it still bites

An idle database can still grow WAL behind a logical slot: the slot only advances when its own database has changes to confirm, while other databases on the server write log. A small heartbeat fixes it:

```sql
SELECT pg_logical_emit_message(false, 'heartbeat', now()::text);
```

Your consumer must handle and acknowledge that message. Slots also hold back cleanup of dead rows, which leads to [bloat](/learn/databases/vacuum-and-wraparound). And a failing `archive_command` fills the same disk with no slot involved.

## When to skip it

With a WAL archive the standby can fetch missed files from, you can run a physical standby without a slot. A long outage then costs a slower catch-up, not a full disk. On a managed database, the provider handles its own replicas. The slots you create for your tools are still yours.
