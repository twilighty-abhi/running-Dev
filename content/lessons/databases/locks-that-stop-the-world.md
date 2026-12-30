---
title: A one millisecond ALTER TABLE can stop your whole app
summary: Understand the lock queue, set lock_timeout on every migration, and know the safe form of each common change.
level: operate
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18
terms: [access exclusive, lock queue, lock_timeout, create index concurrently, not valid, ddl, migration]
models: [blast-radius, trigger-or-loop]
check:
  - q: A report has been reading a table for two minutes. You run ALTER TABLE ADD COLUMN on it. What happens to new SELECTs?
    options: ["They run normally beside the report", "They queue behind the waiting ALTER", "They fail with a lock error", "They cancel the report"]
    answer: 1
    why: The ALTER waits for the report, and later requests that conflict with the waiting ALTER wait behind it.
  - q: A migration with lock_timeout set to 2s fails. What should the pipeline do?
    options: ["Remove the timeout and run it again", "Wait a little and try again, a limited number of times", "Kill all database sessions", "Run it from every app server"]
    answer: 1
    why: Failing fast is the point. Retrying with a pause lets the change slip in between long queries without ever stalling traffic for long.
  - q: CREATE INDEX CONCURRENTLY failed on a duplicate key. What is left behind?
    options: ["Nothing", "An invalid index to drop", "A half-built table", "A lock held until restart"]
    answer: 1
    why: The invalid index is ignored by queries and still costs work on every write. Drop it and build again.
sources:
  - title: "PostgreSQL documentation: Explicit locking"
    url: https://www.postgresql.org/docs/current/explicit-locking.html
    note: Lock modes, and which block a plain SELECT
  - title: "PostgreSQL documentation: ALTER TABLE"
    url: https://www.postgresql.org/docs/current/sql-altertable.html
    note: Lock levels, table rewrites, NOT VALID, VALIDATE and SET NOT NULL
  - title: "PostgreSQL documentation: CREATE INDEX"
    url: https://www.postgresql.org/docs/current/sql-createindex.html
    note: Concurrent builds and invalid indexes
  - title: "GoCardless: Zero-downtime Postgres migrations, the hard parts"
    url: https://gocardless.com/blog/zero-downtime-postgres-migrations-the-hard-parts/
    note: About 15 seconds of API downtime from a queued lock
  - title: "strong_migrations"
    url: https://github.com/ankane/strong_migrations
    note: A catalogue of unsafe changes and safer forms
---
The statement that takes your site down is often instant. Adding a nullable column changes only the catalogue. But it needs an `ACCESS EXCLUSIVE` lock, the one mode that blocks even a plain `SELECT`, and locks are granted in a queue.

So the `ALTER` waits for whoever is reading now, and everyone who arrives later waits behind the `ALTER`. One slow report plus one tiny change equals an outage for as long as the report runs.

```predict
q: A 20 second report is running. An ALTER TABLE arrives, then a primary key lookup on the same table. How long does the lookup take?
options: ["About 1 ms, readers do not block readers", "About 1 ms after the ALTER's own 1 ms", "Until the report ends"]
answer: 2
why: The lookup conflicts with the waiting ACCESS EXCLUSIVE request, so it queues behind it, and that waits for the report.
```

## See it

With exactly those three sessions on PostgreSQL 18:

```sql
SELECT pid, application_name, wait_event_type, pg_blocking_pids(pid) AS blocked_by
FROM pg_stat_activity WHERE backend_type = 'client backend' AND pid <> pg_backend_pid();
```

```text
 pid | application_name | wait_event_type | blocked_by
 134 | report           | Timeout         | {}
 141 | migration        | Lock            | {134}
 148 | app              | Lock            | {141}
```

During an incident, cancel the **migration** (`SELECT pg_cancel_backend(141);`) and the queue drains at once. GoCardless had about 15 seconds of API downtime this way, from adding foreign keys to tables that were new and empty: the referenced table was busy.

## The rule: never wait long for a lock

```sql
SET lock_timeout = '2s';
ALTER TABLE customers ADD COLUMN nickname text;
-- ERROR:  canceling statement due to lock timeout
```

It is off by default. Set it in the migration tool, retry a few times with pauses, and give up loudly. The timeout is how long you are willing to stall traffic.

A short lock wait does not limit how long the change runs once it has the lock. That is the second rule: nothing that scans or rewrites a big table while holding a strong lock.

| You want | Do this instead |
|---|---|
| An index | `CREATE INDEX CONCURRENTLY`, outside a transaction |
| A foreign key or check | `ADD CONSTRAINT ... NOT VALID`, then `VALIDATE CONSTRAINT` |
| `NOT NULL` | a validated `CHECK (col IS NOT NULL)`, then `SET NOT NULL`, which skips the scan |
| A unique constraint | a unique index concurrently, then `ADD CONSTRAINT ... USING INDEX` |
| A column default | a constant is instant; a volatile one rewrites the table |
| A new type or a new name | [expand and contract](/learn/databases/expand-and-contract) |

The default matters more than it looks. In a test, adding `timestamptz DEFAULT now()` kept the same file on disk, because `now()` is evaluated once. Adding `uuid DEFAULT gen_random_uuid()` gave the table a new file: every row rewritten under the exclusive lock.

`VALIDATE CONSTRAINT` takes a much weaker lock, so reads and writes continue while it scans.

```size
small: Add lock_timeout to your migrations today. It is one line and needs nothing else.
medium: A migration linter in CI that rejects blocking forms, retries in the runner, and a timeout on long queries so nothing can hold the queue for minutes.
large: Migrations run by a service that watches lock waits and replication lag, cancels itself when they rise, and keeps reports on replicas.
```

## Where it still bites

Concurrent index builds wait for older transactions, so one long session can make them take hours, and a failed one leaves an invalid index behind. Check `indisvalid` in `pg_index` afterwards. An anti-wraparound autovacuum also holds a lock your `ALTER` must wait for. And several DDL statements in one transaction keep the first lock until the last one finishes.

## When to ignore it

In a maintenance window with the application stopped, take the blocking form. It is simpler and faster. The same goes for a table with a few thousand rows and no long queries, though the timeout is still free.

Decide what to do when it happens in [the migration that waits](/incidents/the-migration-that-waits), and rehearse in [the schema lab](/labs/schema-change).
