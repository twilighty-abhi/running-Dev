---
title: Change the schema under load
summary: Split a column in a busy table while traffic runs, and show that nobody noticed.
time: An evening
order: 5
---
Create a table with five million customers and one column, `name`. Start a load generator that reads and updates customers all the time, and logs every error and every request slower than 200 ms.

Now split `name` into `first_name` and `last_name`, with the application running and two versions of its code live at once.

## Rules

- The load generator never stops.
- Each step can be undone, except the last.
- No request fails, and none waits longer than 200 ms because of you.

Rehearse the order in [the schema lab](/labs/schema-change) first.

```rubric
must:
  - Every schema change ran with a lock timeout, and you saw at least one retry or can show there was none.
  - Old and new code ran side by side, and both were correct.
  - The copy ran in batches with pauses, and you can say how you chose the size.
  - You counted the rows that disagreed between old and new columns before you switched reading.
  - The log shows no failed requests, or you know exactly which step caused them.
  - You waited before dropping the old column, and wrote down what you were waiting for.
```

```reveal
The order is: add the columns, write both, copy the old rows, compare, read the new ones, stop writing the old one, wait, drop it.

Two things go wrong. The first is locks. `ALTER TABLE` needs a short exclusive lock, and if a long query is running, the change waits, and every later query waits behind the change. Set `lock_timeout` to a second or two and try again when it fails.

The second is the copy. One `UPDATE` over five million rows holds locks, writes a flood of log and leaves as many dead rows behind. Batches of a few thousand with a short pause take longer and nobody notices. Choose the size by watching the replication delay and the slow request log, not by taste.

And names do not split cleanly. Some people have one name, some have four. The honest answer to "is the data right?" may be that this column should not have been split. Finding that out before the last step is a good result.
```
