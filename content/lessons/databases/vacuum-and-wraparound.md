---
title: Vacuum is not housekeeping you can postpone
summary: Read bloat and transaction age, find what stops cleanup, and act long before the database refuses writes.
level: diagnose
minutes: 11
verified: 2026-12-31
applies: PostgreSQL 18, with notes on 19
terms: [vacuum, autovacuum, mvcc, bloat, dead tuples, hot update, transaction id wraparound, freeze, repack]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: A table's dead rows keep rising although autovacuum runs on it often. What is the most likely reason?
    options: ["Autovacuum is too aggressive", "An old snapshot is holding them", "The table has no primary key", "shared_buffers is too small"]
    answer: 1
    why: Vacuum may only remove versions that no transaction could still need. A long transaction or a forgotten slot holds that line back.
  - q: The database refuses new transaction IDs to avoid wraparound. Which action is right?
    options: ["VACUUM FULL on the largest table", "Restart in single-user mode", "End what holds old XIDs, then run a plain VACUUM", "Fail over to the standby"]
    answer: 2
    why: VACUUM FULL needs a transaction ID, the standby has the same ages, and single-user mode is no longer needed.
  - q: You delete 80% of a large table and run VACUUM. What happens to the disk space?
    options: ["It returns to the operating system", "It is mostly kept by the table for new rows", "It is freed at the next checkpoint", "It moves to the WAL"]
    answer: 1
    why: Plain VACUUM marks space for reuse. Shrinking the file needs a rewrite such as VACUUM FULL or REPACK.
sources:
  - title: "PostgreSQL documentation: Routine vacuuming"
    url: https://www.postgresql.org/docs/current/routine-vacuuming.html
    note: Space reuse, wraparound thresholds, age queries and recovery steps
  - title: "PostgreSQL documentation: Heap-only tuples"
    url: https://www.postgresql.org/docs/current/storage-hot.html
    note: HOT updates and fillfactor
  - title: "PostgreSQL 19 documentation: REPACK"
    url: https://www.postgresql.org/docs/19/sql-repack.html
    note: Online rewrite and its limits
  - title: "Sentry: Transaction ID wraparound in Postgres"
    url: https://blog.sentry.io/transaction-id-wraparound-in-postgres/
    note: An outage in 2015 and the settings behind it
  - title: "Mailchimp: What we learned from the recent Mandrill outage"
    url: https://mailchimp.com/what-we-learned-from-the-recent-mandrill-outage/
    note: A 2019 wraparound that had been spotted three months earlier
---
An `UPDATE` in PostgreSQL does not overwrite a row. It writes a new version and leaves the old one for transactions that may still need it. This is MVCC, and it is why readers do not block writers. Vacuum is the other half: it removes versions nobody can see any more, and keeps the transaction counter from running out.

Fall behind on the first and the database gets slow and large. Fall behind on the second and it stops accepting writes.

```predict
q: A table of 100,000 rows (4 MB) has every row updated twice, with autovacuum off. How large is it now?
options: ["Still about 4 MB", "About 5 MB", "About 13 MB"]
answer: 2
why: In a test on PostgreSQL 18 it grew to 13 MB with 200,000 dead rows. A following VACUUM removed dead rows but the file stayed 13 MB.
```

## What stops cleanup

Vacuum cannot remove anything newer than the oldest snapshot still alive. In the same test, with one repeatable read transaction left open:

```text
tuples: 0 removed, 233292 remain, 100000 are dead but not yet removable
```

The usual holders are long transactions, sessions idle in transaction, abandoned replication slots, forgotten prepared transactions, and `hot_standby_feedback` from a replica running a long query.

```sql
SELECT pid, state, age(backend_xmin) AS age, left(query, 60)
FROM pg_stat_activity WHERE backend_xmin IS NOT NULL ORDER BY 2 DESC NULLS LAST;
SELECT slot_name, age(xmin), age(catalog_xmin) FROM pg_replication_slots;
SELECT gid, age(transaction) FROM pg_prepared_xacts;
```

## Bloat, and updating without it

Autovacuum starts on a table once dead rows pass `50 + 20%` of its rows. On a 200 million row table that is 40 million dead rows. PostgreSQL 18 caps the trigger with `autovacuum_vacuum_max_threshold` (100 million), which is still large. Lower it per table:

```sql
ALTER TABLE orders SET (autovacuum_vacuum_scale_factor = 0.01);
```

An update that changes no indexed column, and finds room on the same page, is a **HOT** update: no new index entries, and old versions can be pruned without vacuum. A `fillfactor` below 100 leaves that room. In a test with `fillfactor = 70`, updating one row in ten was HOT all 10,000 times. On the full table above, only 85 of 200,000 updates were.

To shrink a table that is already bloated, `VACUUM FULL` blocks everything for the whole rewrite. `pg_repack` does it online, and PostgreSQL 19 adds `REPACK (CONCURRENTLY)`, which locks only for the final swap.

## The countdown

Transaction IDs are 32 bits and compared in a circle, so old rows must be frozen before about two billion newer transactions pass.

| Age or remainder | What happens |
|---|---|
| 200 million old | autovacuum is forced, even if disabled |
| 40 million left | warnings start |
| 3 million left | no new transaction IDs; reads still work |

```sql
SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;
```

The arithmetic is short. At 1,000 writing transactions a second, you use 86 million a day. From an age of 200 million you have about three weeks. Alert at 500 million and treat 1 billion as an incident.

To recover: resolve old prepared transactions, end long ones, drop dead slots, then run a plain `VACUUM` in the affected database. Not `VACUUM FULL`, not `VACUUM FREEZE`.

Sentry lost writes for most of a working day in 2015, with three autovacuum workers and heavy vacuum delay. Mailchimp's engineers noticed IDs at half the limit in November 2018 and filed a ticket. In February 2019 one busy shard reached it.

```size
small: Leave autovacuum on with defaults. Set an idle-in-transaction timeout so a forgotten session cannot block it.
medium: Alert on transaction age, oldest open transaction and dead rows. Lower the scale factor on your few large, busy tables.
large: Give autovacuum more I/O budget and workers, track time to exhaustion per cluster, and design update-heavy tables for HOT with fewer indexes.
```

## Where it still bites

Turning autovacuum down because it shows up in I/O graphs is how most of this starts. A heavily updated database needs it to run more, not less. Multixact IDs, used when several transactions lock a row, have their own separate counter and their own forced vacuum.

## When to ignore it

An insert-mostly database with short transactions will look after itself for years. Keep the age alert anyway. It costs one query, and the failure it catches is a stopped database.
