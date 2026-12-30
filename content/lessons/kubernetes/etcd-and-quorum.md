---
title: The fourth etcd member makes your cluster weaker
summary: Choose a member count from quorum arithmetic, watch the disk, and recover from a full database.
level: design
minutes: 10
verified: 2026-12-31
applies: etcd 3.6 and 3.7
terms: [etcd, quorum, Raft, fsync, compaction, defragmentation, NOSPACE]
models: [numbers-before-opinions, blast-radius]
check:
  - q: A three-member etcd cluster has one dead member. A colleague wants to add a new member before removing the dead one. What is the problem?
    options: ["Nothing, it restores redundancy sooner", "Quorum rises to 3 of 4 while only 2 are healthy", "The new member steals leadership", "The data is copied twice"]
    answer: 1
    why: With four members, three must agree. If the new one fails to join, two healthy members cannot reach three and you cannot even change membership back. Remove first, then add.
  - q: etcd logs that heartbeats are being sent late, and elections follow. CPU and network look normal. What do you check next?
    options: ["The number of namespaces", "Disk sync latency on the members", "The kubelet version", "The API server audit log"]
    answer: 1
    why: etcd syncs its log to disk before acknowledging. A slow or shared disk is the most common cause named by the etcd FAQ.
  - q: etcd reports "database space exceeded". You compact, and the alarm remains. What is still missing?
    options: ["A restart of the API server", "Defragment each member, then disarm the alarm", "A fourth member", "A larger request size limit"]
    answer: 1
    why: Compaction frees pages inside the file but does not shrink it, and the alarm stays until someone disarms it.
  - q: Five members are spread 3 in one zone and 2 in another. The zone with 3 is lost. What happens?
    options: ["The other 2 elect a leader and continue", "Writes stop until members return", "Reads and writes slow down", "The API server takes over as a member"]
    answer: 1
    why: Quorum of five is 3. Two zones cannot survive losing the larger one, however the members are split.
sources:
  - title: "etcd FAQ"
    url: https://etcd.io/docs/v3.6/faq/
    note: Quorum, cluster size, disk latency thresholds, member replacement, space alarm
  - title: "etcd: System limits"
    url: https://etcd.io/docs/v3.6/dev-guide/limit/
    note: 1.5 MiB request limit, 2 GiB default quota, 8 GiB suggested maximum
  - title: "etcd: Maintenance"
    url: https://etcd.io/docs/v3.6/op-guide/maintenance/
    note: Compaction, defragmentation blocking a member, the NOSPACE alarm
  - title: "Kubernetes: kube-apiserver reference"
    url: https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/
    note: Compaction interval 5 minutes, event lifetime 1 hour, per-resource etcd override
---
Every object in the cluster lives in etcd, and etcd accepts a write only when a majority of its members have put it on disk. That one rule decides how many members to run, why a slow disk can look like a network fault, and what happens when half the machines vanish.

```predict
q: A three-member cluster tolerates one failure. How many does a four-member cluster tolerate?
options: ["Zero", "One", "Two", "It depends on which member leads"]
answer: 1
why: A majority of four is three, so only one may fail. You bought another machine that can break and got no extra tolerance.
```

## The arithmetic of quorum

One member is the leader and orders every write. Quorum is more than half.

| Members | Quorum | Can lose |
|---|---|---|
| 1 | 1 | 0 |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |

Run three for most clusters. Run five if you need to take one down for maintenance and still survive a failure. Every added voter is another disk a write may wait for, and the etcd FAQ advises against more than seven. [Try the combinations](/labs/quorum), including zones.

Without quorum there are no writes. The API server cannot change anything, though running pods carry on.

## Why the disk decides

A member syncs each log entry to disk before it acknowledges. So write latency is roughly a disk sync plus a network round trip to enough followers. A disk that stalls delays heartbeats, followers conclude the leader is gone, and an election follows.

The FAQ gives two thresholds at the 99th percentile: `wal_fsync_duration_seconds` under 10 ms and `backend_commit_duration_seconds` under 25 ms. Alert on both. A dedicated SSD fixes more etcd problems than any tuning flag.

## How it fills up

etcd keeps old revisions. The API server asks it to **compact** them every 5 minutes by default, which frees space inside the file. **Defragmentation** gives that space back to the filesystem, and blocks the member while it runs.

The default quota is 2 GiB, with 8 GiB the suggested maximum, and one request may be at most 1.5 MiB. Churn eats the quota faster than size does. Suppose a controller rewrites a 20 KB object ten times a second. That is 200 KB of new revisions a second, or 60 MB in each 5 minute window. If compaction ever stops, 2 GiB is gone in about three hours.

Over quota, etcd raises an alarm and accepts only reads and deletes. Recover in this order:

```bash
# Run with your endpoint and certificate flags.
etcdctl alarm list
etcdctl endpoint status -w table   # size, size in use, quota
# 1. Stop whatever is writing. 2. Compact. 3. One member at a time, followers first:
etcdctl defrag
etcdctl alarm disarm
```

`defrag` acts on the member you point it at. Doing all of them at once stops the cluster.

```note
`etcdctl endpoint status -w table` is the quickest health check there is: it shows the leader, the database size, the share not in use and the quota on one line per member.
```

## Events are the noisy tenant

Events are numerous, short lived (one hour by default) and rarely precious. Large clusters give them their own etcd with the API server's `--etcd-servers-overrides` flag, so that an event storm cannot fill the store that holds everything else.

```size
small: One member, or a managed control plane. With one member a dead disk is a restore, so take snapshots and restore one before you need to.
medium: Three members on separate machines with their own SSDs. Alert on leader changes, sync latency and size against quota. Snapshot on a schedule and copy snapshots elsewhere.
large: Five members, events in a separate etcd, and a written defrag and member replacement procedure that someone has practised.
```

## Where it still bites

Quorum protects against dead machines, not against bad writes. A wrong delete is agreed by the majority and applied everywhere. That needs [backups](/learn/clusters/etcd-care). Stretching members across regions makes every write pay the distance, and two locations cannot give automatic survival of either one, because one of them must hold the majority.

## When to ignore it

On a managed service you cannot see etcd and should not try. Keep two habits anyway: do not let controllers churn objects, and keep large blobs out of Secrets and ConfigMaps.
