---
title: Your database commits at the speed of fsync
summary: Size storage by sync latency, IOPS and throughput separately, and know what a cloud volume gives you when the credits run out.
level: design
minutes: 10
verified: 2026-12-31
applies: Amazon EBS gp2 and gp3, Linux
terms: [fsync, fdatasync, IOPS, throughput, latency, page cache, write-ahead log, gp3, burst credits, iostat]
models: [numbers-before-opinions, find-the-constraint]
check:
  - q: A volume is rated for 16,000 IOPS. A single thread writes and syncs one record at a time, and each sync takes 2 ms. What rate do you get?
    options: ["About 500 a second", "About 2,000 a second", "About 8,000 a second", "About 16,000 a second"]
    answer: 0
    why: One operation at a time at 2 ms each is 1,000 / 2 = 500 a second. The rating needs many operations in flight.
  - q: A volume does 3,000 IOPS and 125 MiB/s. A job writes sequentially in 1 MiB blocks. Which limit does it hit?
    options: ["IOPS, at about 3,000 operations a second", "Throughput, at about 125 operations a second", "Neither", "Both at once"]
    answer: 1
    why: 125 MiB/s divided by 1 MiB is 125 operations, far below 3,000. Large blocks are bound by throughput.
  - q: An fsync call returns an error. Why is calling it again and carrying on unsafe on Linux?
    options: ["It is slow", "The failed pages may already be marked clean, so the retry can succeed without the data", "It doubles the write", "It locks the whole filesystem until the machine is rebooted"]
    answer: 1
    why: This is what PostgreSQL found in 2018. It now stops and recovers from its log instead of retrying.
sources:
  - title: "fsync(2)"
    url: https://man7.org/linux/man-pages/man2/fsync.2.html
    note: What fsync and fdatasync guarantee, and the directory entry
  - title: "AWS: Amazon EBS General Purpose SSD volumes"
    url: https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html
    note: gp3 baseline and maximums, gp2 per-GiB rate and burst credits
  - title: "PostgreSQL wiki: Fsync Errors"
    url: https://wiki.postgresql.org/wiki/Fsync_Errors
    note: Lost writeback errors and the change to PANIC
  - title: "PostgreSQL documentation: Reliability"
    url: https://www.postgresql.org/docs/current/wal-reliability.html
    note: Volatile write caches between the database and the disk
  - title: "sysstat: iostat manual source"
    url: https://github.com/sysstat/sysstat/blob/master/man/iostat.in
    note: Why %util near 100 does not mean a parallel device is saturated
---
`write` returns when the data is in memory. Only `fsync` or `fdatasync` returning means the kernel has pushed it to the device, and that is what a database waits for before it says "committed".

```predict
q: On the same machine, how much faster are 8 KB writes that are never synced than writes synced one by one?
options: ["About twice", "About ten times", "Far more than ten times"]
answer: 2
why: Without a sync you are timing memory. With one you are timing the whole path to stable storage.
```

## Measure the thing you depend on

```bash
fio --name=commit --rw=write --bs=8k --size=200m \
    --fdatasync=1 --runtime=15 --time_based
```

On a laptop's virtual machine, one run gave 16,000 synced writes a second and another 2,300, with a worst sync of 176 ms. With `--fdatasync=0` the same test reported about 1.2 million. Those figures say nothing about your server. They do show that you have to run it where the database will run, more than once, and read the sync percentiles rather than the headline.

A new or renamed file needs one more step: the directory entry must be synced too, or the file may not be there after a crash.

## Three numbers, not one

**Latency** is how long one operation takes. **IOPS** is operations per second. **Throughput** is bytes per second.

`throughput = IOPS × block size`. At 3,000 IOPS and 16 KiB that is about 47 MiB/s. At 1 MiB blocks, 125 MiB/s is only 125 operations.

`operations in flight = IOPS × latency`. One thread syncing in turn, at 2 ms each, can do 500 a second, whatever the volume is rated for. Databases group many commits into one sync for this reason.

## Cloud disks are a network with a meter

A cloud block volume is reached over a network and held to the rates you bought. On AWS, a gp3 volume has a baseline of 3,000 IOPS and 125 MiB/s, and more can be provisioned, up to 80,000 IOPS at no more than 500 per GiB.

The older gp2 type ties performance to size: 3 IOPS per GiB, at least 100. Smaller volumes can burst to 3,000 by spending credits. A 100 GiB volume has a baseline of 300. It passes every short test at 3,000, then in a long job or a busy evening the credits run out and it is ten times slower. Watch the burst balance, or move to gp3.

The instance also has a disk throughput cap, which can be lower than the volume's.

## When a disk is slow

```bash
iostat -xz 1
```

Read `r_await` and `w_await`, the milliseconds per request including queueing, and `aqu-sz`, the average queue. `%util` near 100 on an SSD or array means only that something was always in progress. Such devices serve many requests at once. `io.pressure` shows whether your processes are the ones waiting.

## Failure is not polite

In 2018 PostgreSQL developers found that after a failed writeback, Linux could mark the pages clean, so a second `fsync` succeeded and the data was gone. PostgreSQL now stops on an fsync error and recovers from its write-ahead log.

Durability also depends on everything under the kernel. Controllers and drives may hold writes in volatile caches. Know whether yours are protected.

```size
small: Use the default general purpose volume, gp3 rather than gp2, and monitor free space. Spend the effort on tested backups.
medium: Run fio with a sync on the real volume type before choosing it, and graph await and queue depth for database hosts.
large: Budget IOPS and throughput per database, check instance limits, and alert on write latency. Consider local NVMe only with replication that survives losing the machine.
```

## Where it bites

Never run `fio` against a device or file that holds data you want. A write test on the wrong path destroys it.

A volume restored from a snapshot may be slow until its blocks have been loaded, so a restore drill should include a read of the data.

Turning off sync in a database makes benchmarks wonderful and loses acknowledged transactions on a crash.

## When to skip it

For a stateless service that only logs, disk tuning is wasted time. Ship the logs off the box and leave the volume alone.
