---
title: The upgrade is short. The plan for going back is the work
summary: Choose between dump, pg_upgrade and logical replication by downtime and size, and keep a way back.
level: design
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 14 to 19
terms: [pg_upgrade, major upgrade, logical replication cutover, end of life, sequences]
models: [one-way-door, undo-first]
check:
  - q: You upgrade with pg_upgrade using --link, start the new cluster, and find a bad query plan. How do you get back to the old version?
    options: ["Start the old cluster again", "Run pg_upgrade in reverse", "Restore from backup or use a copy kept apart", "Disable the new planner"]
    answer: 2
    why: Once the new cluster has started in link mode, the old one must not be used. The way back has to exist before you begin.
  - q: After a logical replication cutover, inserts fail with duplicate key errors on the new server. Why?
    options: ["Rows were replicated twice", "Sequence positions were not carried over", "The indexes are corrupt", "Constraints are not supported"]
    answer: 1
    why: Logical replication copies the rows but not the sequence's progress, so the new server hands out used numbers.
  - q: A 3 TB database has a four hour maintenance window each month. Which method fits best as a first choice?
    options: ["Dump and restore", "pg_upgrade", "Logical replication", "Start a new empty cluster"]
    answer: 1
    why: pg_upgrade takes minutes largely regardless of data size, and fits the window with time to verify. Logical replication adds work you do not need here.
sources:
  - title: "PostgreSQL: Versioning policy"
    url: https://www.postgresql.org/support/versioning/
    note: Five years of support per major version and current dates
  - title: "PostgreSQL documentation: Upgrading a cluster"
    url: https://www.postgresql.org/docs/current/upgrading.html
    note: The three methods
  - title: "PostgreSQL documentation: pg_upgrade"
    url: https://www.postgresql.org/docs/current/pgupgrade.html
    note: Link, clone and swap modes, standbys and reverting
  - title: "PostgreSQL 18 release notes"
    url: https://www.postgresql.org/docs/18/release-18.html
    note: Optimizer statistics kept, checksums on by default, --swap
  - title: "PostgreSQL documentation: Logical replication restrictions"
    url: https://www.postgresql.org/docs/current/logical-replication-restrictions.html
    note: Sequences, schema changes and large objects
---
A PostgreSQL major version is supported for five years. Version 14 reached its end on 12 November 2026. If you are on it now, you no longer get security fixes, and the upgrade is this quarter's work.

Minor releases are different: swap the binaries and restart, and do it often. This lesson is about the majors.

```predict
q: Roughly how does pg_upgrade with --link's downtime grow as your data goes from 100 GB to 2 TB?
options: ["About 20 times longer", "About 4 times longer", "Hardly at all"]
answer: 2
why: It does not copy the data files. Its work depends far more on the number of tables and other objects than on their size.
```

## Three methods

| Method | Downtime | Way back | Choose it when |
|---|---|---|---|
| Dump and restore | grows with size | old server untouched | the data is small |
| `pg_upgrade` | minutes | depends on the mode | most cases |
| Logical replication | seconds | old server still there | minutes are too many |

With about 20 GB, dump into a new server during a quiet hour and be done.

## pg_upgrade

```bash
pg_upgrade --check --link \
  --old-datadir /var/lib/pg17 --new-datadir /var/lib/pg18 \
  --old-bindir /usr/lib/postgresql/17/bin --new-bindir /usr/lib/postgresql/18/bin
```

`--check` changes nothing and can run while the old server is up. `--link` shares files with hard links, `--clone` does the same job where the filesystem supports it and leaves the old cluster usable, and PostgreSQL 18 adds `--swap`, fastest with many tables.

The trap is the way back. After a `--link` upgrade starts, or a `--swap` begins moving files, the old cluster is no good. Take a backup you have restored, or upgrade a copy and keep the original.

From PostgreSQL 18, `pg_upgrade` carries planner statistics across, except extended statistics, which removes a common cause of a slow first hour. Checksum settings must match; new 18 clusters have checksums on. Standbys need rebuilding or the documented `rsync` step.

## Logical replication cutover

Build the new server beside the old one, load the schema with `pg_dump --schema-only`, then publish and subscribe. It copies the rows and then follows changes. When lag is zero, pause writes, move the sequences, and point the application at the new server.

The step people miss is the sequences. In a test with a replicated table of 100 rows, the first insert on the new side failed:

```text
ERROR:  duplicate key value violates unique constraint "t_pkey"
DETAIL:  Key (id)=(1) already exists.
```

Generate the fix on the old server, with a margin, and run it on the new one:

```sql
SELECT format('select setval(%L, %s);', schemaname || '.' || sequencename, last_value + 1000)
FROM pg_sequences WHERE last_value IS NOT NULL;
```

PostgreSQL 19 can publish sequence values, which helps when the source is already 19. Also freeze schema changes for the duration, give every table a primary key, and remember that large objects are not replicated.

To keep a way back after the switch, set up replication from the new server to the old one before letting writes in.

```size
small: Dump and restore, or your provider's upgrade button, on a quiet evening after trying it on a restored copy.
medium: pg_upgrade, rehearsed on a restore of production, with timings written down and a go or no-go time in the plan.
large: Logical replication for the databases where minutes matter, rehearsed repeatedly, with reverse replication as the way back.
```

## Where it still bites

The upgrade succeeds and one query gets a new plan. Replay real read traffic against the upgraded copy first and compare the slowest. Extensions must exist for the new version, and they are often what delays a date. Connection poolers, backup tools and monitoring need to support it too.

## When to skip it for now

Running one major behind is a fine habit. There is no prize for upgrading in the first week of a new release. Running an unsupported one is not waiting, it is deciding to skip security fixes.
