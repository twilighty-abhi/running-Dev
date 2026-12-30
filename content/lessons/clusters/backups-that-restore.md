---
title: Restoring a cluster takes three backups, not one
summary: Know what Git, etcd snapshots and Velero each bring back, what none of them do, and prove it with a restore.
level: design
minutes: 10
verified: 2026-12-31
applies: Velero 1.19
terms: [Velero, restore drill, etcd snapshot, GitOps, volume snapshot, RPO, RTO]
models: [replication-is-not-backup, make-it-visible]
check:
  - q: Your whole cluster is defined in Git. A namespace with a database is deleted. What does Git bring back?
    options: ["The manifests, but not the data in the volumes", "Everything, including the rows in the database", "Only the Secrets and the volume claims", "Nothing, since the namespace itself is gone"]
    answer: 0
    why: Git holds what you wrote. It does not hold data, or objects created at run time such as generated Secrets and volume bindings.
  - q: Velero's file system backup of a running database volume completes without errors. What should you doubt?
    options: ["That the files really reached object storage", "That the files are consistent, since they were not read at one instant", "That the schedule ran on the right cluster", "That the upload was encrypted in transit"]
    answer: 1
    why: It reads live files over time. A database needs its own backup, or a snapshot coordinated with hooks, and a restore test.
  - q: You restore a Velero backup into the same namespace to undo a bad change to a ConfigMap. Nothing changes. Why?
    options: ["The backup is empty", "By default Velero skips resources that already exist", "ConfigMaps are never backed up", "Restores need quorum of five"]
    answer: 1
    why: Restores are non-destructive by default. An existing object is left alone unless you set the update policy or remove it first.
sources:
  - title: "Velero: How Velero works"
    url: https://velero.io/docs/main/how-velero-works/
    note: Object and volume backup, not strictly atomic, existing resources skipped
  - title: "Velero: File system backup"
    url: https://velero.io/docs/main/file-system-backup/
    note: Not a point in time copy, static repository encryption key
  - title: "Velero: Restore reference"
    url: https://velero.io/docs/v1.19/restore-reference/
    note: Namespace mappings
  - title: "etcd: Disaster recovery"
    url: https://etcd.io/docs/v3.6/op-guide/recovery/
    note: What a snapshot restore does
---
"We back up the cluster" usually means one thing was copied, and the restore needs three. What you declared lives in Git. What the cluster accumulated lives in etcd. What your users typed lives in volumes and databases. Each needs its own copy, and no copy of one stands in for another.

```predict
q: You restore last night's etcd snapshot after someone deleted a namespace at noon. What happens to orders written to a database outside the cluster since last night?
options: ["Those orders are lost along with the namespace", "They are untouched, but every object in the cluster goes back to last night", "They are replayed into etcd from the database log", "Only the orders are restored, and the objects stay"]
answer: 1
why: etcd holds cluster objects, not application data. The snapshot rewinds all objects for all teams, which is why it is a blunt tool for one namespace.
```

## What each brings back

| Source | Brings back | Does not bring back | Use it for |
|---|---|---|---|
| Git | Desired state you wrote | Data, generated objects, anything applied by hand | Rebuilding a cluster |
| etcd snapshot | Every object, as of one moment | Volume contents; partial restore | Losing the control plane |
| Velero | Chosen objects, optionally volumes | Strict consistency across objects | One namespace, or moving clusters |
| Database backups | Rows, to a point in time | Anything about the cluster | Anything you cannot retype |

Things that fall between: certificates and encryption keys, secrets that live only in an external store, DNS records, load balancer settings, and images in a registry that was inside the dead cluster.

## Velero

It saves objects to object storage and can snapshot volumes or copy their files. A schedule and a safe restore look like this:

```bash
velero schedule create shop-nightly --schedule="0 2 * * *" \
  --include-namespaces shop --ttl 720h
velero restore create --from-backup BACKUP_NAME \
  --namespace-mappings shop:shop-restore
```

Restoring beside the original lets you compare and copy back what you need. Watch three limits. A file system backup is not a point in time copy. Velero's repositories for file copies use one static, common encryption key, so anyone who can read the bucket can read the data: restrict the bucket. And a restore into a cluster skips objects that exist unless told otherwise.

## Choose your losses

The interval between backups is your recovery point, the most you can lose. Hourly snapshots mean up to an hour of changes. The recovery time is everything from noticing to verified, and you only know it by doing it. Say detection takes 10 minutes, deciding 20, restoring 15 and checking 15. That is an hour, and the restore command was a quarter of it.

Keep copies outside the cluster and the account, with retention that an attacker with cluster admin cannot shorten. Alert when a backup is missing, not only when one fails. [Recovery](/learn/recovery/backups-as-a-system) takes this further.

## A drill that means something

Once a quarter, build an empty cluster, restore into it using only what is stored outside production, and have someone who did not write the runbook follow it. Record the time and every step that needed a person's memory. Those are the findings.

```size
small: Everything declared in Git, database backups copied elsewhere, one restore tried. Skip cluster backup tools until the cluster holds state Git does not.
medium: Add hourly etcd snapshots or your provider's equivalent, Velero for stateful namespaces, and a quarterly drill.
large: Recovery objectives per service, immutable copies in another account and region, automated restore tests, and a rehearsal of losing a whole cluster.
```

## Where it still bites

Restored objects can act on the world as they appear: a CronJob sends yesterday's emails again, an operator creates a second cloud resource. Restore order matters, with definitions before the resources that use them and operators before their objects. A faithfully backed up mistake restores just as faithfully, so keep several generations.

## When to ignore this

A cluster that holds nothing but what Git can recreate needs no Velero. Test that claim by rebuilding it, since most such clusters turn out to hold a Secret somebody typed in.
