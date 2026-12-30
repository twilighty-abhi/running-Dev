---
title: Every schema change is deployed while two versions are running
summary: Split a rename or type change into steps that old and new code both survive, and backfill without anyone noticing.
level: design
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18
terms: [expand and contract, backfill, dual write, zero downtime migration, rename column]
models: [one-way-door]
check:
  - q: You rename a column and deploy the code that uses the new name. Why do errors appear even if both happen within seconds?
    options: ["The database caches the old name", "Old instances still use the old name", "Renames rewrite the table", "Indexes must be rebuilt first"]
    answer: 1
    why: During a rolling deploy both versions serve traffic. No order of one rename and one deploy satisfies both.
  - q: You backfill before deploying the code that writes both columns. What is wrong afterwards?
    options: ["Nothing", "Later writes are missing or stale", "The old column is deleted", "The backfill fails on locks"]
    answer: 1
    why: Old code keeps writing only the old column. Write both first, so that everything the backfill has passed stays correct.
  - q: Which step cannot be undone by deploying the previous version?
    options: ["Adding the new column", "Reading from the new column", "Dropping the old column", "Writing to both"]
    answer: 2
    why: The data is gone, and older code expects it. Wait until no version you might roll back to uses it.
sources:
  - title: "Stripe: Online migrations at scale"
    url: https://stripe.com/blog/online-migrations
    note: Dual writing, moving reads, then writes, then removing old data
  - title: "PostgreSQL documentation: ALTER TABLE"
    url: https://www.postgresql.org/docs/current/sql-altertable.html
    note: Which changes lock or rewrite
  - title: "OpenAI: Scaling PostgreSQL"
    url: https://openai.com/index/scaling-postgresql/
    note: Rate-limited backfills and a strict limit on schema changes
---
A rolling deploy means old code and new code use the database at the same time, often for minutes, and for much longer if you roll back. A change that only one of them understands breaks the other.

So never change a thing in place. Add the new shape beside the old, move over, and remove the old one later. It is called expand and contract, and it turns one risky step into several dull ones.

```predict
q: You must rename customers.phone to phone_e164 and change its format, with no downtime. How many separate releases or operations is a safe version?
options: ["One migration and one deploy", "Two: add, then drop", "About six"]
answer: 2
why: Add, write both, backfill, read new, stop writing old, drop. Each is safe by itself.
```

## Six steps

| Step | Kind | Old code still works because |
|---|---|---|
| 1. Add `phone_e164`, nullable | database | it ignores the column |
| 2. Write both columns | deploy | the old one is still filled |
| 3. Backfill old rows | job | nothing it reads changes |
| 4. Read the new column | deploy | both are still written |
| 5. Stop writing the old column | deploy | no running code reads it |
| 6. Drop the old column | database | no running code names it |

Step order is the whole trick. Try to get it wrong in [the schema lab](/labs/schema-change). Note step 5: if `phone` is `NOT NULL`, drop that constraint before code stops writing it.

"Write both" can be done in the application or by a trigger. A trigger catches writers you forgot, such as admin scripts. It also hides logic in the database, so remove it in the same plan that added it.

## A backfill that nobody notices

One `UPDATE` across five million rows holds its row locks until the end, writes a burst of log that replicas must replay, and leaves five million dead rows. Do it in batches that commit:

```sql
CREATE OR REPLACE PROCEDURE backfill_phone(batch int)
LANGUAGE plpgsql AS $$
DECLARE last bigint := 0; hi bigint;
BEGIN
  LOOP
    SELECT max(id) INTO hi FROM
      (SELECT id FROM customers WHERE id > last ORDER BY id LIMIT batch) b;
    EXIT WHEN hi IS NULL;
    UPDATE customers SET phone_e164 = '+91' || phone
      WHERE id > last AND id <= hi AND phone_e164 IS NULL;
    COMMIT;
    last := hi;
    PERFORM pg_sleep(0.1);
  END LOOP;
END $$;
CALL backfill_phone(5000);
```

It walks the primary key, so each batch is cheap, and it can be run again after a failure. A real job should also read replication lag between batches and slow down when it rises.

The duration is `rows / batch x (batch time + pause)`. For 50 million rows, batches of 5,000 at 50 ms plus 100 ms of pause come to 1,500 seconds, about 25 minutes. OpenAI says that with their rate limits a backfill can take more than a week. Slow is fine. It is a job, not a deploy.

## Prove it before you switch

```sql
SELECT count(*) FILTER (WHERE phone_e164 IS DISTINCT FROM '+91' || phone) AS wrong,
       count(*) AS total FROM customers;
```

For a change that is not a simple formula, read both in the application for a while, serve the old one and log differences. Stripe did this when moving data between tables.

```size
small: If a minute of downtime at night is acceptable, say so and do the change in one step. That is a legitimate decision, written down.
medium: Expand and contract for anything a running version depends on. One batched backfill script that you reuse.
large: Make it the only allowed way. Lint migrations for destructive changes, throttle backfills on lag, and schedule the contract step as tracked work.
```

## Where it still bites

The contract step gets forgotten, and half-migrated tables pile up. Give it a date and an owner when you start. Readers you do not deploy, such as analytics jobs, change data capture and another team's service, need to be found before you drop anything. Data does not always convert cleanly, and the mismatch count is where you find out.

## When to ignore it

Adding a table or a nullable column that nothing reads yet is already an expansion and needs no ceremony. So is any change to a service you can stop. Then [change the schema under load](/capstones/change-the-schema) once, to learn what the steps feel like.
