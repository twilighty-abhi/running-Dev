---
title: "\"Saved\" is a place, and you choose which one"
summary: Name exactly where a row is when your app tells the customer yes, and decide which failures it survives.
level: design
minutes: 9
verified: 2026-12-31
applies: PostgreSQL 18
terms: [wal, write-ahead log, commit, fsync, synchronous_commit, checkpoint, durability, full page writes]
models: [follow-one-request]
check:
  - q: synchronous_commit is off. The server loses power 100 ms after your app received success for an order. What can be true after restart?
    options: ["The order is missing and the database is consistent", "The database is corrupt and must be restored", "The order is there, because commit returned", "Half of the order's rows are there"]
    answer: 0
    why: With synchronous_commit off, the last moments of commits can be lost. Recovery still replays whole transactions in commit order, so you lose orders, not consistency. Turning fsync off is what risks corruption.
  - q: A primary has one synchronous standby and synchronous_commit is on. When the client hears yes, where is the commit record?
    options: ["In the primary's memory only", "Flushed to disk on the primary only", "Flushed to disk on the primary and the standby", "Applied and visible to queries on the standby"]
    answer: 2
    why: The default level waits for a flush on both. Visibility on the standby needs remote_apply.
  - q: A commit is waiting for a standby and the client gives up after 30 seconds. What does the client know?
    options: ["The transaction rolled back", "Nothing, because it may be committed", "The transaction is committed on both servers", "The standby is down and the data is lost"]
    answer: 1
    why: The commit record is already in the primary's log before the wait starts. No answer is not the same as no commit, which is why retries need an idempotency key.
sources:
  - title: "PostgreSQL documentation: Write ahead log settings"
    url: https://www.postgresql.org/docs/current/runtime-config-wal.html
    note: The five synchronous_commit levels and what each waits for, and the default
  - title: "PostgreSQL documentation: Asynchronous commit"
    url: https://www.postgresql.org/docs/current/wal-async-commit.html
    note: The size of the loss window, and why the risk is loss and not corruption
  - title: "PostgreSQL documentation: Log-shipping standby servers"
    url: https://www.postgresql.org/docs/current/warm-standby.html
    note: Waiting for synchronous standbys
---
When your app shows "Order placed", the row is not necessarily in the table. What is true, by default, is narrower: a description of the change is on the primary's disk, in the write-ahead log (WAL). The table's own pages are updated in memory and written out later.

Every durability question comes down to where that log record is when the client hears yes. You can move that point, per transaction, and each position has a price.

```predict
q: You run PostgreSQL with default settings and one asynchronous standby. The primary's disk dies one second after a commit returned. Is the order safe?
options: ["Yes, commit means it is on disk", "Yes, the standby has it", "Not necessarily, the standby may not have received it", "No, commit only means it is in memory"]
answer: 2
why: Commit waited for the primary's own disk. An asynchronous standby is usually close behind, but nothing made the client wait for it.
```

## The path of one commit

1. The backend changes the page in shared memory and writes a WAL record into a buffer.
2. At commit it flushes the WAL up to that record to disk, with `fsync` or a similar call.
3. If synchronous standbys are configured, it waits for them.
4. It answers the client.
5. Some time later, a checkpoint writes the changed table pages to disk.

A crash between steps 4 and 5 is fine. On restart the database replays the log from the last checkpoint. That is why the log is the thing to protect, and why replication, point-in-time recovery and change data capture are all built from it.

Step 2 is usually the slow one. Many sessions committing at once share a flush, so throughput can rise with concurrency while each commit still [pays for one sync](/learn/linux/disks-and-fsync).

You can watch the log grow. These two inserts ran on an idle PostgreSQL 18, straight after a checkpoint:

```sql
SELECT pg_current_wal_lsn() AS before \gset
INSERT INTO orders (customer, total_cents) VALUES (42, 1850);
SELECT pg_wal_lsn_diff(pg_current_wal_lsn(), :'before') AS bytes;
-- first insert: 35096 bytes. The next one: 184 bytes.
```

The first change to a page after a checkpoint logs the whole page (`full_page_writes`), so a torn write can be repaired. This is why very frequent checkpoints make a database write far more log.

## Where "yes" can be

`synchronous_commit` picks the point. The default is `on`.

| Level | The client hears yes when the commit is | Can still be lost if |
|---|---|---|
| `off` | recorded in memory | the primary crashes within about 600 ms |
| `local` | flushed on the primary | the primary's storage dies |
| `remote_write` | also written by the standby's OS | primary dies and standby machine crashes |
| `on` | also flushed on the standby | both lose their storage |
| `remote_apply` | also replayed on the standby | both lose their storage |

The last three differ only when `synchronous_standby_names` is set. With it empty, `on` behaves like `local`. The 600 ms is three times `wal_writer_delay`, which defaults to 200 ms.

You do not have to pick one level for the whole database. A page view and a payment can share a server:

```sql
BEGIN;
SET LOCAL synchronous_commit = off;  -- this transaction only
INSERT INTO page_views (path) VALUES ('/menu');
COMMIT;
```

`off` cannot corrupt the database. `fsync = off` can, after an operating system crash, and belongs only on a database you are happy to rebuild.

```size
small: Leave the defaults. One server, fsync on, synchronous_commit on. Your risk is losing the whole disk, and backups answer that, not commit settings.
medium: Add a standby and decide, per kind of write, whether losing the last second is acceptable. Usually it is not for money and is for logs and counters.
large: Make the level part of the design of each write path. Wait for a standby in another zone for orders and payments, and measure what that wait costs at peak.
```

## Where it still bites

Every promise above rests on the storage telling the truth. A drive or controller with a volatile write cache that acknowledges a flush early will lose "durable" commits in a power cut. On cloud block storage you trust the provider's definition of a completed write.

And a lost answer is not a lost commit. If the connection drops after step 2, the row exists and the client does not know. Give each order an idempotency key with a unique constraint, so a retry cannot create a second one.

## When to ignore all this

If you can rebuild the data from somewhere else, such as a cache table, a search index or a test database, turn `synchronous_commit` off and take the speed. Spending a disk flush to protect data you can regenerate in a minute buys nothing.

Follow the same insert as a story in [one write, all the way down](/stories/one-write).
