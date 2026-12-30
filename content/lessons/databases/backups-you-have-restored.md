---
title: A backup is a restore you have already done
summary: Set up base backups and WAL archiving, restore to the minute before a mistake, and schedule the drill that keeps it true.
level: operate
minutes: 11
verified: 2026-12-31
applies: PostgreSQL 17 and 18
terms: [pitr, point in time recovery, pg_basebackup, pg_combinebackup, wal archiving, incremental backup, restore drill]
models: [replication-is-not-backup, make-it-visible]
check:
  - q: You keep a weekly base backup and all WAL since. One archived WAL file from Tuesday is missing. It is now Friday. How far can you restore from Sunday's backup?
    options: ["To Friday, skipping the gap", "Only up to the missing file on Tuesday", "Only to Sunday's backup", "Nowhere, the backup is useless"]
    answer: 1
    why: Recovery replays WAL in order and cannot jump a gap. Everything after the missing file is unreachable until you have a newer base backup.
  - q: Someone ran DELETE without WHERE twenty minutes ago and orders are still arriving. What do you do first?
    options: ["Restore over the production server", "Fail over to the standby", "Restore to a separate server, just before the statement", "Restore last night's dump over the table"]
    answer: 2
    why: A separate restore gives you the deleted rows without losing the twenty minutes of good orders. The standby already replayed the delete.
  - q: Your backup job emails on failure and you have received no email for two months. What does that tell you?
    options: ["Nothing until you check the newest backup", "Backups have succeeded for two months", "The email system is definitely broken", "The retention policy is working"]
    answer: 0
    why: A job that never runs, or cannot send mail, is silent too. Alert on the age of the newest verified backup.
sources:
  - title: "PostgreSQL documentation: Continuous archiving and point-in-time recovery"
    url: https://www.postgresql.org/docs/current/continuous-archiving.html
    note: Archive command rules, archive_timeout, timelines, incremental backups and the unreported failures
  - title: "GitLab: Postmortem of database outage of January 31"
    url: https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/
    note: Backups that failed unseen and a restore nobody owned
  - title: "Google SRE book: Data integrity"
    url: https://sre.google/sre-book/data-integrity/
    note: Restores as the goal, and testing recovery continuously
---
Nobody wants backups. They want the data back, at a chosen moment, within a time the business can stand. Until you have done that once, you have files and a belief.

In [GitLab's outage of 2017](/replays/gitlab-2017), the nightly dump had been failing on a version mismatch, the failure emails were rejected, and disk snapshots were not enabled on the database servers. What saved them was a snapshot taken by chance six hours earlier.

```predict
q: A nightly pg_dump at 02:00 succeeds every night. At 16:00 someone drops the orders table. How much do you lose if the dump is your only backup?
options: ["Nothing", "About an hour", "About fourteen hours", "Exactly one day"]
answer: 2
why: Everything written since 02:00 is gone. A dump is a picture of one moment. To reach any other moment you need the log.
```

## Two ingredients

**A base backup** is a physical copy of the whole cluster, taken while it runs. **The WAL archive** is every log file written since, shipped somewhere else. Restore the first, replay the second, and stop where you like. This is point-in-time recovery.

```ini
wal_level = replica          # the default
archive_mode = on            # needs a restart
archive_command = 'test ! -f /backup/wal/%f && cp %p /backup/wal/%f'
archive_timeout = 60s        # a quiet database still ships every minute
```

That command is the documentation's example and writes to a local path, which is fine for learning and useless in a fire. In production, use a tool such as pgBackRest, Barman or WAL-G that writes to object storage in another account. Whatever ships the files must return success only when the file is safe, and must never overwrite a different file of the same name.

```bash
pg_basebackup -D /backup/full -c fast
pg_verifybackup /backup/full
```

PostgreSQL 17 and later can take incremental copies, holding only changed blocks. It needs `summarize_wal = on`, and you rebuild a full copy before starting it:

```bash
pg_basebackup -D /backup/incr --incremental=/backup/full/backup_manifest
pg_combinebackup /backup/full /backup/incr -o /backup/combined
```

PostgreSQL does not track which backup depends on which. Delete the full one and every incremental built on it is waste.

## Restore to the minute before

Copy the base backup to a **different machine**, create an empty file named `recovery.signal` in it, and add:

```ini
restore_command = 'cp /backup/wal/%f %p'
recovery_target_time = '2026-12-30 22:19:48+00'
recovery_target_action = 'pause'   # look before you commit
archive_mode = off                 # do not write into the real archive
```

Start it. In a test of exactly this, with a `DELETE` two seconds after the target, the log said:

```text
LOG:  starting point-in-time recovery to 2026-12-30 22:19:48.211642+00
LOG:  recovery stopping before commit of transaction 862, time 2026-12-30 22:19:50.293689+00
LOG:  pausing at the end of recovery
```

The server is now read-only. Query it. If you stopped too early, set a later target and restart. If you are satisfied, copy the lost rows back to production, or run `SELECT pg_wal_replay_resume();` to open this copy for writes. That starts a new timeline, a new branch of history, so keep the `.history` files.

## The drill

Restore on a schedule, by machine. Each run should start a server from the newest backup, replay to a recent time, check row counts and one business rule, record how long it took, and delete itself. That duration is your real recovery time.

Alert on the age of the newest archived file and the newest successful restore, measured from outside the database. Some archive command failures, such as a command not found, never appear in `pg_stat_archiver`.

```size
small: Use your provider's point-in-time recovery, or a nightly dump stored in another account. Restore it by hand once a month and run a query you care about.
medium: Base backups plus WAL archiving to object storage, an automated weekly restore, and a named owner. Write down the measured time.
large: Incremental backups, restores running continuously across the fleet, immutable copies in a separate account, and a tested way to recover one table or one customer.
```

## Where it still bites

One missing WAL file ends recovery at that point. Configuration files are not in the log, so keep them in Git. Encryption keys stored only beside the database are lost with it.

Replay time grows with the write volume since the base backup. A weekly base backup on a busy system can mean hours of replay on top of the copy.

A replica is not on this list. It faithfully repeats your mistake within moments.

## When to skip it

For data you can regenerate from a source of truth, rebuilding is the backup. Test the rebuild instead. Then spend an afternoon on [restoring for real](/capstones/restore-for-real) with the data you cannot regenerate.
