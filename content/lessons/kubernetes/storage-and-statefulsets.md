---
title: A StatefulSet keeps names and disks, not your data safe
summary: Decide where volumes are created, what deletes them, and what a StatefulSet promises and leaves to you.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [PersistentVolume, PersistentVolumeClaim, StorageClass, StatefulSet, CSI, snapshot, reclaim policy]
models: [replication-is-not-backup, one-way-door]
check:
  - q: A pod with a zonal disk is Pending and every node with free CPU is in another zone. Which setting would have helped at first creation?
    options: ["reclaimPolicy Retain", "volumeBindingMode WaitForFirstConsumer", "ReadWriteOncePod", "A larger volume"]
    answer: 1
    why: It delays creating the disk until the pod is placed, so the disk appears where the pod can run. It does not move an existing disk.
  - q: You delete a PersistentVolumeClaim whose StorageClass uses the default reclaim policy. What happens to the disk?
    options: ["It is kept for reuse", "It is deleted", "It is snapshotted first", "It is detached and archived"]
    answer: 1
    why: The default for a dynamically provisioning StorageClass is Delete. Use Retain for data you care about, and keep backups anyway.
  - q: A StatefulSet update has a broken image. You revert the template, but the pod stays broken. Why?
    options: ["Reverts need a new name", "It waits for the broken pod to become ready", "The disk is read only", "The old image was removed"]
    answer: 1
    why: With ordered management the controller waits for the pod to be ready before continuing. After reverting, delete the broken pod by hand.
sources:
  - title: "Kubernetes documentation: StatefulSets"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/
    note: Identity, ordering, volume retention, the broken rollout that needs manual repair
  - title: "Kubernetes documentation: Storage classes"
    url: https://kubernetes.io/docs/concepts/storage/storage-classes/
    note: Binding mode and reclaim policy defaults
  - title: "Kubernetes documentation: Persistent volumes"
    url: https://kubernetes.io/docs/concepts/storage/persistent-volumes/
    note: Access modes, expansion, protection finalizers
  - title: "Kubernetes 1.36 release announcement"
    url: https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/
    note: Volume group snapshots stable and crash consistent
---
A StatefulSet is often read as "Kubernetes can run my database". What it gives is narrower: each pod gets a stable name and keeps its own volume. Replication, failover, backup and upgrades of the data are still yours, or an operator's.

```predict
q: You scale a three replica StatefulSet down to one. What happens to the two volumes no longer in use?
options: ["They are deleted", "They are kept, along with their claims", "They are merged into the first", "They move to a shared pool"]
answer: 1
why: By default scaling down or deleting a StatefulSet leaves the claims. Scale up again and each pod finds its old data, which may be weeks old.
```

## Claim, class, volume

A **PersistentVolumeClaim** asks for storage. A **StorageClass** says how to make it. A CSI driver creates the disk and a **PersistentVolume** records it.

Two settings in the class matter more than the rest, and the defaults are not the safe ones for data:

```yaml kubernetes title="storageclass.yaml"
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: data }
provisioner: ebs.csi.aws.com # use your platform's driver
volumeBindingMode: WaitForFirstConsumer
reclaimPolicy: Retain
allowVolumeExpansion: true
```

Unset, binding is `Immediate`, which can create a zonal disk in a zone where the pod cannot run. Unset, reclaim is `Delete`, so removing the claim removes the disk. Volumes can grow where expansion is allowed, not shrink.

`ReadWriteOnce` means one **node**, not one pod. Two pods on that node can both write. Where only one pod may, use `ReadWriteOncePod`.

## What a StatefulSet promises

- Pods are named `db-0`, `db-1`, `db-2`, and a replacement takes the same name and claim.
- With a headless Service, each has its own DNS name.
- By default they start in order and update from the highest number down.
- At most one pod holds each name, which is why it will not replace a pod on a silent node by itself. See [when a node dies](/learn/kubernetes/when-a-node-dies).

The ordering has a sharp edge. If an update produces a pod that never becomes ready, the rollout stops and reverting the template is not enough. You must also delete the broken pod. Know this before the night you need it.

## Snapshots are not backups

A volume snapshot captures blocks at a moment, as if the power had been cut. Group snapshots, stable since 1.36, do that across several volumes at once. A database can usually recover from such a copy, but nobody asked it to flush first, and a snapshot often lives in the same account and region as the disk. Keep [real backups](/learn/databases/backups-you-have-restored) and restore them.

```size
small: Use a managed database. If you must self host, one replica, Retain, and a nightly dump to object storage that you have restored once.
medium: Databases on the cluster only with a maintained operator and someone who knows both. Spread replicas across zones and give them a disruption budget.
large: Separate node pools and storage classes for stateful work, tested failover, volume group snapshots as a convenience and application level backups as the guarantee.
```

## Where it still bites

A local volume ties a pod to one machine; lose the machine and the data is gone with it. A network volume takes time to detach and attach, so failover is slower than for stateless pods. And nodes have a limit on attached volumes that a dense scheduler can hit.

## When to ignore it

For caches and scratch data that rebuild themselves, a Deployment with temporary storage is simpler and recovers faster. Whether databases belong in the cluster at all is its [own question](/learn/databases/databases-on-kubernetes).
