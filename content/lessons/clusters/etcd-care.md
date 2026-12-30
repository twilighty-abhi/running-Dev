---
title: A snapshot you have never restored is a file, not a backup
summary: Replace a dead member, take snapshots that include what restore needs, and restore without confusing the cluster.
level: expert
minutes: 11
verified: 2026-12-31
applies: etcd 3.6, Kubernetes 1.38, K3s 1.37
terms: [etcdctl, etcdutl, snapshot, restore, revision bump, member replacement, learner, defragmentation]
models: [replication-is-not-backup, one-change-at-a-time]
check:
  - q: You restore a Kubernetes cluster from a snapshot taken six hours ago, without bumping the revision. What can go wrong?
    options: ["Nothing, because etcd reconciles revisions by itself", "Controllers hold caches newer than the store and behave unpredictably", "The snapshot is rejected as too old to load", "Every certificate in the cluster is reissued"]
    answer: 1
    why: Revisions go backwards, so watchers may never refresh. Bump the revision and mark it compacted to force them to list again.
  - q: One of three members is dead for good. What is the order of work?
    options: ["Add the new member, then remove the dead one", "Remove the dead member, then add the replacement", "Restore all three from a snapshot", "Restart the other two first"]
    answer: 1
    why: Removing first keeps quorum at two of two. Adding first makes it three of four with only two healthy.
  - q: Which is enough to rebuild a lost K3s cluster from object storage?
    options: ["The snapshot alone", "The snapshot and the original server token", "The kubeconfig and the snapshot", "The agent disks"]
    answer: 1
    why: The token decrypts confidential data in the datastore. Without it the snapshot cannot be used.
sources:
  - title: "etcd: Disaster recovery"
    url: https://etcd.io/docs/v3.6/op-guide/recovery/
    note: Snapshot and restore, revision bump, new membership
  - title: "etcd: Runtime reconfiguration"
    url: https://etcd.io/docs/v3.6/op-guide/runtime-configuration/
    note: Removing and adding members, learners
  - title: "etcd: Maintenance"
    url: https://etcd.io/docs/v3.6/op-guide/maintenance/
    note: Compaction, defragmentation and the space alarm
  - title: "K3s: etcd-snapshot"
    url: https://docs.k3s.io/cli/etcd-snapshot
    note: Cluster reset and restore steps
  - title: "etcd: Upgrade from 3.5 to 3.6"
    url: https://etcd.io/docs/v3.6/upgrades/upgrade_3_6/
    note: The minimum 3.5 patch before upgrading
---
etcd needs little attention until it needs all of it. The work that pays is boring: watch a few numbers, know the member replacement order by heart, and restore a snapshot somewhere harmless before you must do it for real.

[etcd and quorum](/learn/kubernetes/etcd-and-quorum) covers disk latency, compaction, defragmentation and the space alarm. This lesson is the procedures.

```predict
q: Two of three members are permanently lost. The third is healthy and has all the data. Can you add new members to it?
options: ["Yes, with member add", "No, a membership change needs a majority", "Yes, after a restart", "Only if it is the leader"]
answer: 1
why: Changing membership is a write and needs quorum. The way out is to start a new cluster from that member's data, ideally from a snapshot.
```

Set up the alias once per session. On kubeadm, use `healthcheck-client` certificates:

```bash
E="sudo etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt --key=/etc/kubernetes/pki/etcd/healthcheck-client.key"
$E endpoint status --cluster -w table
$E alarm list
```

## Snapshots

```bash
$E snapshot save /var/backups/etcd-$(date +%F-%H%M).db
sudo etcdutl snapshot status /var/backups/FILE.db -w table
```

Since 3.6 you save with `etcdctl` and inspect or restore with `etcdutl`. A snapshot alone does not rebuild a cluster. Keep with it: `/etc/kubernetes/pki`, the encryption configuration if Secrets are encrypted at rest, and the kubeadm config. On K3s keep the server token. Send them elsewhere, encrypted, since a snapshot contains every Secret.

## Replace a dead member

```bash
$E member list -w table
$E member remove DEAD_MEMBER_ID
kubectl delete node DEAD_NODE
```

Then join a fresh machine as a control plane with `kubeadm join`, which adds the member for you. Run `sudo kubeadm reset` first if you are reusing the old host. For etcd you run yourself, add the replacement as a learner, which does not vote, and promote it when it has caught up:

```bash
$E member add etcd-4 --learner --peer-urls=https://10.0.0.14:2380
$E member promote MEMBER_ID
```

One change at a time. Check health between changes.

## Restore

Restore only when quorum is gone for good or the data is wrong. Stop every API server first. All members restore from the same file:

```bash
sudo etcdutl snapshot restore snapshot.db \
  --name cp1 --data-dir /var/lib/etcd-restored \
  --initial-cluster cp1=https://10.0.0.11:2380,cp2=https://10.0.0.12:2380,cp3=https://10.0.0.13:2380 \
  --initial-advertise-peer-urls https://10.0.0.11:2380 \
  --initial-cluster-token restore-1 \
  --bump-revision 1000000000 --mark-compacted
```

Repeat on each node with its own name and address, then point the etcd static pod's data volume at the new directory. The revision bump keeps numbers from going backwards, so that every watcher lists again. The etcd documentation says a bump of one billion covers a week-old snapshot below about 1,500 writes a second.

K3s wraps this. On every node run `k3s-killall.sh`, then on the first server:

```bash
sudo k3s server --cluster-reset --cluster-reset-restore-path=/var/lib/rancher/k3s/server/db/snapshots/FILE
sudo systemctl start k3s
```

On the other servers delete `/var/lib/rancher/k3s/server/db/`, start K3s, then start the agents. Stop outside clients such as CI first. On new hardware add `--token` with the original value.

## Where it still bites after a restore

The cluster now believes the past. Objects created since the snapshot are gone while their containers may still run, and things you deleted return. Reconcile from Git, restart controllers that keep their own state, and check volumes and load balancers against reality.

## Upgrading etcd

Before moving from 3.5 to 3.6, bring every member to 3.5.32 or later and take a snapshot. Older patches have known upgrade blockers.

```size
small: Scheduled snapshots copied off the machine. Restore one into a throwaway cluster twice a year.
medium: Hourly snapshots to storage with retention locks, alerts when one is missing or suddenly small, and a timed restore drill each quarter.
large: Automate member replacement with a human approving. Rehearse total loss, and measure the whole recovery, not the restore command.
```

## When to ignore this

On managed Kubernetes you cannot reach etcd. Your equivalent is [backups of objects and data](/learn/clusters/backups-that-restore) and the ability to rebuild the cluster.
