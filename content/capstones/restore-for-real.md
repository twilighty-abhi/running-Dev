---
title: Restore for real
summary: Destroy a database and bring it back, with a stopwatch and a witness.
time: Half a day
order: 4
---
Everybody has backups. Set up a Postgres with at least a few gigabytes of data, a stream of new rows, and the backup system you would use at work. Then lose it.

## The exercise

1. Write down your promise: how much data you may lose, and how long you may be gone.
2. While rows are still arriving, delete a table with a wrong `WHERE`, or drop it.
3. Wait ten minutes before you "notice".
4. Restore to the moment just before the mistake, on a different machine.
5. Work out what to do with the ten minutes of good rows that came after the mistake.

Then do it again with the original machine and its cloud account out of reach, using only what is stored elsewhere.

```rubric
must:
  - The promise was written before the restore, with two numbers.
  - You restored to a chosen minute, not only to last night.
  - You measured the whole time, from noticing to the app using the new database.
  - You proved the data is right by comparing something, not by looking at it.
  - You decided what happens to the rows written after the mistake, and could explain it to the people affected.
  - The second round worked without the original account, including the keys to decrypt the backup.
  - The runbook was changed after the first round.
```

```reveal
The restore itself is rarely the longest part. Watch how the time divides: noticing, deciding, finding the right moment, copying the data, replaying the log, pointing the app at the new place, and checking. Copying a terabyte at 200 MB a second is already an hour and a half.

Finding the moment is easier if you logged it. `pg_waldump` or the application's own log can tell you when the bad statement ran. Restore to just before it with `recovery_target_time`, and set the target to stop and wait, so that you can look before you commit.

The rows after the mistake are the real decision. Usually you restore beside the damaged database, copy the lost table back, and keep everything else. Rolling the whole database back is simpler and throws away ten minutes of everyone's orders.

The second round fails for most people because of one small thing: a key, a password or a DNS account that lived only in the place they lost.
```
