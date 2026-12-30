---
title: Your database can be 5% busy and still have no room
summary: Count the connections your fleet can open, size a pool from query time, and find what holds connections while doing nothing.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18, PgBouncer 1.26
terms: [pgbouncer, connection pool, max_connections, transaction pooling, idle in transaction, too many clients]
models: [find-the-constraint, queues-explode]
check:
  - q: Forty app pods each have a pool of 20. PostgreSQL has max_connections of 100. What happens at peak?
    options: ["The pools share the 100 fairly", "Pods are refused connections once the slots are gone", "PostgreSQL queues the extra connections", "Queries slow down evenly"]
    answer: 1
    why: 40 x 20 is 800 possible connections. PostgreSQL does not queue them, it refuses with an error. A pooler is where the queue can live.
  - q: A service runs 600 queries a second, each taking 5 ms. About how many connections are busy on average?
    options: ["3", "60", "600", "3,000"]
    answer: 0
    why: Busy connections equal arrival rate times time held, so 600 x 0.005 = 3. A pool of a few dozen is already generous.
  - q: You switch PgBouncer to transaction pooling. Which application habit breaks?
    options: ["Running transactions", "Setting a session variable once after connecting", "Using SELECT FOR UPDATE inside a transaction", "Sending NOTIFY"]
    answer: 1
    why: The next transaction may run on a different server connection, so session state set earlier is not there. Use SET LOCAL inside the transaction.
sources:
  - title: "PostgreSQL documentation: How connections are established"
    url: https://www.postgresql.org/docs/current/connect-estab.html
    note: One server process per connection
  - title: "PostgreSQL documentation: Resource consumption"
    url: https://www.postgresql.org/docs/current/runtime-config-resource.html
    note: work_mem applies per operation, so memory multiplies
  - title: "PgBouncer: Features"
    url: https://www.pgbouncer.org/features.html
    note: Pooling modes and what transaction mode breaks
  - title: "PgBouncer: Configuration"
    url: https://www.pgbouncer.org/config.html
    note: Defaults for pool size, client limit and queue wait
  - title: "OpenAI: Scaling PostgreSQL"
    url: https://openai.com/index/scaling-postgresql/
    note: Connection storms, pooling and co-locating the pooler
---
"Timed out waiting for a connection" on a database with idle CPU is a sign that connections are being held, not used. Adding more of them is the usual response and mostly delays the same failure.

Each PostgreSQL connection is a server process. The default `max_connections` is 100, three of which are kept for superusers. You can raise it, but every backend costs memory and bookkeeping, and `work_mem` (4 MB by default) can be taken several times by each running query.

```predict
q: Orders open a transaction, then call a payment provider. The call normally takes 0.3 s and today takes 12 s. How many more connections does the order path need?
options: ["About 4 times", "About 12 times", "About 40 times", "The same"]
answer: 2
why: Connections needed are request rate times time held. 12 / 0.3 = 40. The database did no extra work at all.
```

## Little's law, on your pool

`connections busy = requests per second x seconds each one holds a connection`

At 18 orders a second and 0.35 s held, that is 6. At 12.05 s it is 217. With a pool of 40, the rest wait, including page loads that never touch payments. You can watch it happen in [the database is bored](/incident/pool-exhausted).

The fix is to hold less, in this order:

1. No network calls inside a transaction. Save the order, commit, then charge, with the result recorded separately.
2. Timeouts on every call you still make while holding one.
3. A limit in the database for the ones you missed:

```sql
ALTER ROLE app SET idle_in_transaction_session_timeout = '10s';
ALTER ROLE app SET statement_timeout = '5s';
```

Both are off by default. Find today's offenders first:

```sql
SELECT pid, state, now() - xact_start AS in_txn, left(query, 60)
FROM pg_stat_activity
WHERE xact_start IS NOT NULL ORDER BY xact_start LIMIT 10;
```

## Put a queue where you can see it

PgBouncer accepts many client connections and shares a few server ones.

```ini
[databases]
tiffin = host=10.0.0.5 dbname=tiffin

[pgbouncer]
pool_mode = transaction        ; default is session
default_pool_size = 20         ; per user and database pair
max_client_conn = 1000         ; default 100
query_wait_timeout = 5         ; default 120 seconds
```

This fragment leaves out listening and authentication settings. The pool size is your concurrency limit. Past it, clients wait, and `query_wait_timeout` turns a hopeless wait into a fast error.

| Mode | A server connection is yours for | Use when |
|---|---|---|
| session | your whole connection | the app needs session features |
| transaction | one transaction | most web applications |
| statement | one statement | autocommit only |

Transaction mode breaks session state: `SET`, `LISTEN`, session advisory locks, SQL-level `PREPARE`, and temporary tables that outlive a transaction. Protocol-level prepared statements work when `max_prepared_statements` is above zero. Check your driver and ORM before switching.

Sizing: start near the busy count from Little's law at peak, with headroom, and keep the sum of all pools comfortably under `max_connections`, leaving room for migrations, monitoring and you.

```size
small: The pool built into your framework. Count instances times pool size and keep it under max_connections. Set an idle-in-transaction timeout.
medium: PgBouncer in transaction mode once instances or serverless functions multiply connections. Alert on time spent waiting for a connection.
large: Poolers close to the applications, separate pools per workload so a report cannot starve checkout, and limits on how fast new connections may be opened.
```

## Where it still bites

A pooler is another thing that can fail, so run more than one. Restarting a whole fleet at once makes every process connect at the same moment. OpenAI describes such connection storms exhausting the limit, and reports that pooling cut average connection time from 50 ms to 5 ms in their benchmarks.

And separate pools multiply. Ten poolers with a pool of 20 can open 200 server connections.

## When to skip it

One application with a handful of long-lived processes does not need PgBouncer. Its own pool already reuses connections, and every extra hop is something to run.
