---
title: Your recovery time is bytes divided by throughput, plus everything you forgot
summary: Estimate a restore from data size and measured speeds, find the longest path, and know which change shortens it.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [restore time, throughput, hydration, critical path, wal replay, rto]
models: [numbers-before-opinions, find-the-constraint]
check:
  - q: A 2 TB backup copies at 200 MB per second. About how long is the copy alone?
    options: ["17 minutes", "45 minutes", "3 hours", "28 hours"]
    answer: 2
    why: 2,000,000 MB / 200 is 10,000 seconds, just under 3 hours.
  - q: Network takes 20 minutes, then database restore 4 hours and file sync 6 hours run in parallel, then verification 1 hour. How long is the recovery?
    options: ["7 hours 20 minutes", "11 hours 20 minutes", "5 hours 20 minutes", "6 hours"]
    answer: 0
    why: Parallel steps cost the longer one. 20 minutes + 6 hours + 1 hour. Speeding up the database changes nothing.
  - q: A volume created from a snapshot mounts in a minute. Why can the service still be slow for hours?
    options: ["Snapshots are compressed and unpack on first boot", "Blocks are fetched from object storage as they are read", "The filesystem must be checked in the background", "Encryption keys are applied one file at a time"]
    answer: 1
    why: The volume is usable before its data has arrived. Reads of missing blocks wait for them.
sources:
  - title: "AWS: Initialize Amazon EBS volumes"
    url: https://docs.aws.amazon.com/ebs/latest/userguide/ebs-initialize.html
    note: Blocks are downloaded from S3 to volumes created from snapshots, and the paid initialization rate of 100 to 300 MiB/s
  - title: "AWS: Archive retrieval options"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html
    note: Retrieval times for Glacier storage classes
  - title: "PostgreSQL documentation: Continuous archiving and point-in-time recovery"
    url: https://www.postgresql.org/docs/current/continuous-archiving.html
    note: Recovery replays the log written since the base backup
  - title: "GitLab: Postmortem of database outage of January 31"
    url: https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/
    note: A recovery whose length was set by slow copying
---
Recovery targets rarely fail in design review. They fail on a division nobody did. The data is a certain size, it moves at a certain speed, and no amount of urgency changes the quotient.

Do the sum now, while you can still change the answer.

```predict
q: A 4 TB database restores from object storage at 250 MB per second. The target is 4 hours. What do you conclude?
options: ["Comfortably met", "Met if nothing goes wrong", "Already missed by the copy alone", "Impossible to say without testing"]
answer: 2
why: 4,000,000 / 250 is 16,000 seconds, or 4 hours 27 minutes, before a single log record is replayed. A test is still needed, but this design has already failed.
```

## The whole sum

`restore time = provision + copy + replay + rebuild + warm + verify`

Here is a worked case. The speeds are assumptions to replace with yours.

| Step | Working | Time |
| --- | --- | --- |
| Create hosts and network | from code | 15 min |
| Copy base backup | 4,000,000 MB at 250 MB/s | 4 h 27 min |
| Replay 12 hours of log | 20 MB/s written is 864 GB, replayed at 100 MB/s | 2 h 24 min |
| Rebuild an index, check | | 1 h |
| Warm the cache | | 30 min |
| **Total** | | **about 8 h 36 min** |

Look at where the time goes. Copy and replay are four fifths of it. A base backup every 4 hours instead of every 12 caps replay at 48 minutes. More parallel streams help the copy until something else is the limit: the source, the network, the target disks or an API rate limit.

## Times that hide

- **Lazy loading.** A cloud volume made from a snapshot is usable at once and fetches blocks from object storage as they are needed. AWS sells a set initialization rate between 100 and 300 MiB/s. At 300 MiB/s, a full 4 TiB takes about 3.9 hours to arrive.
- **Archive tiers.** S3 Glacier Deep Archive standard retrievals typically finish within 12 hours. That is 12 hours before the first byte moves.
- **Distance.** 100 TB over a full 1 Gbit/s link is 800,000 seconds, more than nine days.
- **Derived data.** A search index or a vector index that must be rebuilt has its own throughput and its own sum.
- **People.** Finding the runbook, getting access and choosing the recovery point can take longer than a small restore.

## Recovery is a graph

Services depend on each other, so the total is the longest path through the recovery, not the sum of the steps and never the average.

`network 20m → identity 40m → secrets 30m → database 4h → app 20m → verify 1h`

Add a file sync of 6 hours that runs beside the database. The path through the files is 20 + 40 + 30 + 360 + 20 + 60 minutes, 8 hours 50 minutes, and it is the one that counts. The fix is to take it off the path, by keeping the files replicated already, not to tune everything.

Then multiply. A procedure that restores one customer in 20 minutes restores 300 customers, one at a time, in 100 hours. Bulk restore is a separate thing to build.

## Measure, do not estimate

Time a real restore and keep the number beside the target.

```bash
#!/usr/bin/env bash
set -euo pipefail
start=$(date +%s)
pg_basebackup -h "$SOURCE" -D /restore/data -c fast
echo "copy seconds: $(( $(date +%s) - start ))"
du -sh /restore/data
```

That measures a copy from a live server, which is a fair first figure for network and disk. Your drill should time your actual backup tool, then replay, then your checks.

```size
small: Restore once and write down the minutes. At a few gigabytes the data is quick and the person finding the steps is the slow part.
medium: A timed restore every month, with the size trend beside it, and an alert when the estimate crosses the target.
large: Model the critical path per tier, rehearse bulk and partial restores, and reserve the capacity the restore needs.
```

## Where it still bites

Throughput during a real disaster is not throughput on a quiet Tuesday. Everyone in your region may be restoring too, and your quotas in the other region may be lower than you think. GitLab's 2017 recovery was held to about 18 hours largely by how slowly the copy moved. See [the replay](/replays/gitlab-2017).

Data grows. A sum that passed a year ago may not pass now.

## When to skip it

If the whole database is under 10 GB, skip the table and run the restore. It will take less time than the estimate.
