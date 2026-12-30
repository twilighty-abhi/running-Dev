---
title: RAID keeps you running and gets nothing back
summary: Match mirrors, RAIDZ and Ceph to the failure each survives, do the capacity sum, and know the smallest sizes that make sense.
level: design
minutes: 11
verified: 2026-12-31
applies: OpenZFS 2.x, Ceph with replicated pools
terms: [RAID, ZFS, vdev, RAIDZ2, mirror, scrub, resilver, Ceph, OSD, replication factor]
models: [replication-is-not-backup, blast-radius]
check:
  - q: A ZFS pool is two RAIDZ1 groups of four disks. Which failure loses the pool?
    options: ["One disk in each group", "Two disks in the same group", "Any single disk", "None, ZFS keeps spare copies"]
    answer: 1
    why: Data is striped across groups, and each RAIDZ1 group survives one failure. Losing a whole group loses the pool.
  - q: Three Ceph nodes, three copies, minimum two. One node dies. What is true?
    options: ["Writes stop at once", "Writes continue with two copies, and there is nowhere to rebuild the third", "Ceph rebuilds the third copy on the two survivors", "All data is lost"]
    answer: 1
    why: Copies go on different hosts, so three copies need three hosts. The cluster runs degraded until the node returns or is replaced.
  - q: A script deletes a directory on a mirrored pool with hourly snapshots held in the same pool. What gets the files back?
    options: ["The second disk of the mirror", "A snapshot, if the pool survives", "A scrub of the whole pool", "A resilver onto a new disk"]
    answer: 1
    why: The mirror repeats the deletion. A snapshot keeps the old blocks, but it lives and dies with the pool, so it is not a backup.
sources:
  - title: "OpenZFS: zpoolconcepts"
    url: https://openzfs.github.io/openzfs-docs/man/master/7/zpoolconcepts.7.html
    note: Mirror and RAIDZ fault tolerance and usable space
  - title: "OpenZFS: zfsconcepts"
    url: https://openzfs.github.io/openzfs-docs/man/master/7/zfsconcepts.7.html
    note: Snapshots
  - title: "Proxmox VE: Host system administration"
    url: https://pve.proxmox.com/pve-docs/chapter-sysadmin.html
    note: ECC advice and no ZFS on a RAID controller with its own cache
  - title: "Ceph: Pool, PG and CRUSH configuration"
    url: https://docs.ceph.com/en/latest/rados/configuration/pool-pg-config-ref/
    note: Replica count and minimum replicas for writes
  - title: "Ceph: Hardware recommendations"
    url: https://docs.ceph.com/en/latest/start/hardware-recommendations/
    note: Drives, memory and network for a cluster
---
A degraded array still serving files feels like safety. It is availability. The same array will delete, encrypt or corrupt your data on every disk at once when software asks it to.

So ask of each layer which failure it survives, and keep a [backup](/learn/recovery/backups-as-a-system) for all the others.

```predict
q: Eight 10 TB disks as one RAIDZ2 group. Roughly how much can you store?
options: ["80 TB", "60 TB", "40 TB", "20 TB"]
answer: 1
why: Two disks' worth goes to parity, leaving 6 x 10 TB. Real usable space is lower after overhead and the free space you should keep.
```

## One machine: ZFS or RAID

| Layout | Survives | Usable | Good for |
|---|---|---|---|
| Mirrors, striped | 1 disk per pair | Half | Databases, VMs, fast rebuilds |
| RAIDZ1 | 1 disk per group | n - 1 | Small disks, data you can restore |
| RAIDZ2 | 2 disks per group | n - 2 | Bulk storage |

ZFS checksums every block and, with redundancy, repairs what it finds bad. A **scrub** reads everything to find rot before you need that sector. Give ZFS the raw disks through a plain controller, not a RAID card with its own cache, and use ECC memory.

```text
zpool create -o ashift=12 tank mirror /dev/disk/by-id/A /dev/disk/by-id/B
zpool scrub tank
zpool status -x
```

`ashift` sets the sector size and cannot be changed later for that group. Use `by-id` names, so a replaced controller does not shuffle your pool.

The danger window is the **resilver**, when a replacement disk is filled and the survivors work hardest. Refilling 20 TB at 200 MB/s takes 100,000 seconds, more than a day, and longer while serving. That is why large disks get two parity disks or mirrors.

Test that a degraded pool reaches a human. A failed disk nobody noticed is how two failures happen.

## Several machines: Ceph

Ceph stores copies on different hosts and keeps serving when one dies. Block, file and object storage come from one cluster.

With three copies you get a third of the raw space: 3 nodes x 4 x 4 TB is 48 TB raw and 16 TB of data, before the headroom you must keep for recovery. Writes continue while at least two copies exist.

Three hosts is the floor and behaves like it: after a failure there is nowhere to rebuild the third copy. Four or five hosts let Ceph heal itself, if the survivors have the free space. Plan on enterprise SSDs, a fast network and memory per disk daemon.

## The simpler answer, often

A database that replicates itself on local disks ([replication](/learn/databases/replication-and-slots)) is faster and easier to understand than the same database on a distributed disk. For two hypervisors, scheduled ZFS replication covers a lot, with a known loss window.

```size
small: A two disk mirror, scheduled scrubs, snapshots, and a backup on another machine that leaves the building.
medium: Mirrors or RAIDZ2 per server, snapshots sent to a second box, replication inside the applications.
large: Ceph on five or more storage hosts with its own network and someone who owns it, or a bought array if nobody can.
```

## Where it still bites

A full pool slows and then stops. Alert well before 80% used, and treat that figure as a rule of thumb.

Matching drives from one batch age together. Mix them.

New file system features have had data loss bugs. On data that matters, stay a release behind and read the notes before turning a feature on, because some changes to a pool cannot be reversed.

## When to ignore this

If the data is rebuildable, such as a build cache, stripe it or use one disk and spend the money on the backup of what is not.
