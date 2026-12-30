---
title: Zero data loss is bought with write availability
summary: Turn two business numbers into a replication setting, and know what stops working when you choose it.
level: design
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18
terms: [synchronous replication, quorum commit, synchronous_standby_names, rpo, rto, async]
models: [numbers-before-opinions, one-way-door]
check:
  - q: A primary has one standby named in synchronous_standby_names. The standby's machine dies. What happens to writes?
    options: ["They continue without protection", "Commits wait until a synchronous standby returns", "They fail at once with an error", "The primary restarts read-only"]
    answer: 1
    why: PostgreSQL keeps its promise and waits. With one candidate, the second server made you less available. Name two and require any one.
  - q: You write 50 orders a second and replicate asynchronously with 300 ms of lag. The primary is destroyed. About how many confirmed orders are lost?
    options: ["None", "About 15", "About 300", "About 50,000"]
    answer: 1
    why: 50 a second times 0.3 seconds is 15. Lag times write rate is the size of the loss.
  - q: A commit is waiting for the standby and an operator cancels the query. What is the state of the data?
    options: ["Rolled back on both servers", "Committed on the primary, maybe not on the standby", "Committed on both servers", "Held until the standby returns"]
    answer: 1
    why: The commit was already written locally. Cancelling only stops the waiting, and PostgreSQL warns you of exactly this.
sources:
  - title: "PostgreSQL documentation: Log-shipping standby servers"
    url: https://www.postgresql.org/docs/current/warm-standby.html
    note: Synchronous replication, FIRST and ANY, and waiting when standbys are missing
  - title: "PostgreSQL documentation: Write ahead log settings"
    url: https://www.postgresql.org/docs/current/runtime-config-wal.html
    note: synchronous_commit levels, settable per transaction
  - title: "Patroni documentation: Replication modes"
    url: https://patroni.readthedocs.io/en/latest/replication_modes.html
    note: Loss bounds in asynchronous mode and the limits of synchronous mode
---
Ask a business how much data it can lose and the answer is "none". Ask whether checkout may stop because a second server is rebooting and the answer is also "no". You cannot have both with two machines. Pick on purpose, or your defaults pick for you.

Two numbers frame it. **RPO**, the recovery point objective, is how much recent data you may lose. **RTO**, the recovery time objective, is how long you may be down. Get them per kind of data, not one for the company.

```predict
q: You add one synchronous standby so that no order can be lost. What did you do to the availability of writes?
options: ["Raised it, because there are two servers", "Left it unchanged", "Lowered it, because writes now need both"]
answer: 2
why: A commit now needs the primary and the standby. If either is down, writes wait. Availability of two things in series is lower than of one.
```

## What each choice costs

| Setup | Lost if the primary is destroyed | Writes stop when | Extra commit time |
|---|---|---|---|
| Asynchronous | lag x write rate | primary is down | none |
| One synchronous standby | nothing confirmed | either server is down | one round trip |
| Any 1 of 2 standbys | nothing confirmed | primary, or both standbys | the faster round trip |

The third row is the useful one. It is called quorum commit:

```ini
synchronous_standby_names = 'ANY 1 (standby_b, standby_c)'
```

One slow or dead standby does not hurt, because the other answers. Failover must then check both and promote the one that has the commit, which is a job for [a failover manager](/learn/databases/failover-and-split-brain), not for a person guessing at night.

## The arithmetic of distance

A synchronous commit waits at least one round trip to the standby. Between zones in a region that is typically a millisecond or two. Between continents it is tens to hundreds of milliseconds.

The wait happens while row locks are held. If checkout updates one stock row for a popular dish, and each commit holds its lock for 70 ms of round trip, that row can take about 1,000 / 70 = 14 orders a second. No amount of CPU raises that ceiling.

So the common design is synchronous inside a region and asynchronous across regions. You accept losing seconds when a whole region is lost, and nothing when one machine or zone is.

Mix levels in one database. Payments keep the default and page views use `SET LOCAL synchronous_commit = local`.

## What "no loss" leaves out

While a commit waits, it is already on the primary's disk. Cancel it and you get this, from a real PostgreSQL 18:

```text
WARNING:  canceling wait for synchronous replication due to user request
DETAIL:  The transaction has already committed locally, but might not have been replicated to the standby.
```

A client timeout can do the same. Other sessions can then see a row that a failover may not keep. A primary restart during the wait can likewise make a commit appear that was never acknowledged.

Model your own numbers in [the failover lab](/labs/failover).

```size
small: Asynchronous or no standby at all. State the loss honestly, such as "up to a day, from backups", and check that the business agrees.
medium: A standby in a second zone. Asynchronous is often right. Go synchronous for money, and then add a second standby so one failure does not stop writes.
large: Quorum commit across three zones, asynchronous to a second region, and a written RPO per data set with someone's name on it.
```

## Where it still bites

Synchronous replication protects against losing a server, not against a bad statement. A `DELETE` is replicated as faithfully as an order.

Patroni's `synchronous_mode` drops back to unprotected writes when no standby is available, to keep you up. `synchronous_mode_strict` blocks writes instead. Know which you are running, because the difference only shows on the worst day. Even strict mode cannot cover the cancelled wait above.

## When to ignore this

If every write can be replayed from elsewhere, such as events you can reread from a queue, asynchronous replication plus replay is simpler and faster than waiting. The queue must keep them longer than your worst lag, and the writes must be safe to apply twice.
