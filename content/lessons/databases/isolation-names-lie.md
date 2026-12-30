---
title: The name of an isolation level is not its promise
summary: Spot the race your transaction allows, and fix it with a constraint, a lock or serializable with retries.
level: expert
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18, MySQL 8
terms: [isolation level, read committed, repeatable read, serializable, snapshot isolation, write skew, lost update, jepsen, select for update]
models: [follow-one-request]
check:
  - q: Two requests each read "1 portion left", then each subtract 1 under read committed. What is the stock?
    options: ["0, one request fails", "1", "-1", "An error for both"]
    answer: 2
    why: The check happened in the application on a value that was already stale. Each update applies to the newest row.
  - q: Two riders each see that two people are on shift, and each removes themselves, under repeatable read. What can happen?
    options: ["Both succeed and nobody is on shift", "One gets an error", "One waits for the other and then fails", "Both are rolled back"]
    answer: 0
    why: They changed different rows based on the same reading. This is write skew, which snapshot isolation allows.
  - q: You switch a transaction to serializable. What must the application now do?
    options: ["Lock every table first", "Retry failed transactions", "Run fewer connections", "Read from replicas"]
    answer: 1
    why: PostgreSQL detects the dangerous pattern and aborts one transaction. Without a retry, users see the error.
sources:
  - title: "PostgreSQL documentation: Transaction isolation"
    url: https://www.postgresql.org/docs/current/transaction-iso.html
    note: The default level, what each allows, and retries
  - title: "Jepsen: MySQL 8.0.34"
    url: https://jepsen.io/analyses/mysql-8.0.34
    note: Anomalies under MySQL's repeatable read
  - title: "Jepsen: Amazon RDS for PostgreSQL 17.4"
    url: https://jepsen.io/analyses/amazon-rds-for-postgresql-17.4
    note: A snapshot isolation violation across primary and readers
---
"We use transactions, so it is safe." A transaction makes your statements all happen or none. It does not, by default, stop another transaction from changing what you just read.

The levels have standard names, and databases give those names different meanings. Test the behaviour you rely on.

```predict
q: One portion is left. Two PostgreSQL transactions each SELECT the stock, see 1, and run UPDATE stock SET left_count = left_count - 1. Default settings. What is left?
options: ["0", "-1", "The second one gets an error"]
answer: 1
why: The default is read committed. The second update waits, then applies to the new value. Both saw 1, both sold it. A test on PostgreSQL 18 ended at -1.
```

## The levels in PostgreSQL

| Level | Each statement or transaction sees | Still possible |
|---|---|---|
| Read committed (default) | a new snapshot per statement | stale checks, changing reads |
| Repeatable read | one snapshot per transaction | write skew |
| Serializable | as if one at a time | errors you must retry |

"Read uncommitted" behaves as read committed. Repeatable read is snapshot isolation.

MySQL's default is also called repeatable read, and it is weaker. Jepsen found that MySQL 8.0.34 allows lost updates, write skew and read skew under it, on a healthy single server.

## Write skew

Tiffin needs one rider on shift. Asha and Ben both check there are two, then each goes off shift:

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM riders WHERE on_shift;   -- 2
UPDATE riders SET on_shift = false WHERE name = 'asha';
COMMIT;   -- Ben does the same at the same time
```

Run together, both commit and nobody is on shift. They wrote different rows, so nothing collided. Under `SERIALIZABLE`, one of them got:

```text
ERROR:  could not serialize access due to read/write dependencies among transactions
HINT:  The transaction might succeed if retried.
```

## Three fixes, in order of preference

1. **Let the database check.** `UPDATE stock SET left_count = left_count - 1 WHERE dish = 1 AND left_count > 0;` and treat zero rows updated as sold out. Or a `CHECK (left_count >= 0)` or unique constraint.
2. **Lock what you decide on.** `SELECT ... FOR UPDATE` makes the second request wait and reread. Lock rows in a consistent order to avoid deadlocks.
3. **Use serializable** where the rule spans many rows, with a retry loop around the whole transaction, including its reads.

## Across machines

A replica adds another layer. Jepsen reported that Amazon RDS for PostgreSQL multi-AZ clusters, versions 13.15 to 17.4, let readers see transactions in an order the primary did not, which breaks snapshot isolation on a healthy cluster. If a decision matters, read and write on the primary.

```size
small: Keep the default. Put rules in constraints and conditional updates, which work at any level and any load.
medium: Name the handful of rules that must never break, such as money and stock, and write a test that runs two requests at once against each.
large: Serializable for those paths with retry built into your data layer, and check what your managed or distributed database really guarantees.
```

## Where it still bites

A retry repeats whatever the transaction did outside the database, such as sending an email. Do that after commit. Heavy contention turns serializable into a stream of retries. ORMs that read, change in memory and save the whole object overwrite other people's changes at every level below repeatable read.

## When to ignore it

Append-only writes, and reads where a slightly mixed picture is harmless, need nothing beyond the default. Most queries are like that. The work is finding the few that are not.
