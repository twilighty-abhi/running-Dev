---
title: If you are afraid to wipe it, the lab is not finished
summary: Back up what Git cannot hold, rebuild the whole lab on a schedule, time it, and delete what you no longer learn from.
level: operate
minutes: 10
verified: 2026-12-31
applies: K3s 1.37, Talos 1.15, Proxmox VE 9.3
terms: [rebuild, restore drill, etcd snapshot, K3s token, 3-2-1, pruning]
models: [replication-is-not-backup, undo-first, smallest-version]
check:
  - q: You copied your K3s etcd snapshots to the NAS. All servers die. You still cannot restore. What did you most likely forget?
    options: ["The kubeconfig", "The server token", "The container images", "The DHCP leases"]
    answer: 1
    why: The token encrypts confidential data in the datastore. Without the same token the snapshot is unusable.
  - q: Everything in your cluster is in Git. What can a rebuild from Git alone not return?
    options: ["The Deployments", "The data in your database volumes", "The ingress rules", "The namespaces"]
    answer: 1
    why: Git holds what you declared. Rows written by the application exist only on the volume, so they need their own backup.
  - q: When does a backup count as working?
    options: ["When the job reports success", "When you have restored it and checked the contents", "When the file is large enough", "When it is copied twice"]
    answer: 1
    why: A green job can copy an empty directory for months. Only a restore shows that what you need is there and readable.
sources:
  - title: "K3s: etcd-snapshot"
    url: https://docs.k3s.io/cli/etcd-snapshot
    note: Scheduled and manual snapshots and their defaults
  - title: "K3s: Backup and restore"
    url: https://docs.k3s.io/datastore/backup-restore
    note: The server token must be saved with the data
  - title: "Talos: Disaster recovery"
    url: https://docs.siderolabs.com/talos/v1.15/build-and-extend-talos/cluster-operations-and-maintenance/disaster-recovery
    note: Taking and recovering from an etcd snapshot
  - title: "Proxmox Backup Server: Installation"
    url: https://pbs.proxmox.com/docs/installation.html
    note: Backups of virtual machines on separate hardware
---
The end of every lab project is the same test. Wipe it, and get it back with written steps before dinner. If that thought worries you, the lab has become a pet, and you are no longer learning from it, only feeding it.

```predict
q: Your lab is fully described in Git. You reinstall the three nodes and point Flux at the repository. What is most likely to stop you first?
options: ["Git will be too slow", "A secret, key or token that existed only on the old machines", "Kubernetes will refuse the same names", "The switch needs replacing"]
answer: 1
why: The things nobody commits are the ones typed once, such as a decryption key, a join token, a DNS credential or a password in your head.
```

## What Git cannot hold

| What | How to keep it |
|---|---|
| etcd | K3s takes snapshots at midnight and noon and keeps 5 on each server. Copy them off the machines |
| K3s server token | `/var/lib/rancher/k3s/server/token`, stored in your password manager |
| Database | The operator's base backups and write-ahead log to another box |
| Volumes and files | Longhorn backup, restic or Borg, encrypted |
| Virtual machines | Proxmox Backup Server on separate hardware |
| Keys | The age key and the Talos secrets, offline, in two places |

Aim for three copies, on two kinds of storage, one away from home, and one that the lab's own credentials cannot delete. [Backups as a system](/learn/recovery/backups-as-a-system) goes further.

Take a snapshot by hand before any risky change:

```bash
sudo k3s etcd-snapshot save                          # K3s
talosctl -n 192.168.10.21 etcd snapshot db.snapshot  # Talos
```

Restoring a K3s cluster from a snapshot, on one server with K3s stopped:

```bash
sudo systemctl stop k3s
sudo k3s server --cluster-reset \
  --cluster-reset-restore-path=/path/to/snapshot
sudo systemctl start k3s
```

The other servers then delete `/var/lib/rancher/k3s/server/db` and rejoin. Practise this while nothing depends on the result.

## The drill, once a quarter

1. Write what you expect to lose and how long it will take.
2. Wipe. Follow only the written steps, on a laptop that holds nothing cached.
3. Every time you improvise, write the step down.
4. Record the time, and what did not come back.

The first attempt usually finds a circle: the password manager is in the cluster, the address of the backup box is only in the dead DNS server. That discovery is the point. [Rebuild from nothing](/learn/recovery/rebuild-from-nothing) treats the same problem at work.

## The restore sum

Suppose 200 GB of data comes back over 1 GbE at a real 110 MB a second. That is 1,820 seconds, about half an hour, before any database replay. From a cloud copy over a 100 Mbit line at about 11 MB a second it is five hours. See [restore arithmetic](/learn/recovery/restore-arithmetic).

## Keep it small

Every service is something to patch, back up and restore. Once a quarter, list what runs, and delete anything you have not looked at or learned from since the last list. Deleting is safe when the definition is in Git: you can bring it back.

Power follows the same rule. Switching off a 40 W cluster for 16 hours a day saves 19 kWh a month, about ₹155. For a 500 W rack it saves about 240 kWh, near ₹1,900.

```size
small: "Git for configuration, one copy of the data on a USB disk, one restore test a quarter."
medium: "A backup box, scheduled snapshots copied off the nodes, and a full wipe each quarter."
large: "Add an off-site copy that the lab cannot delete, a second site and a timed failover."
```

Small, medium and large here mean your budget or need.

## Where it still bites

A rebuild can succeed and still be wrong: an empty database starts happily. Check the contents, not the pods. Off-site copies of a large media library are expensive and slow, so decide which data you could stand to lose and say so in writing.

## When to ignore this

Throwaway clusters need no backups; delete them. And the box holding your family's photos is not a lab. Back it up, and leave it alone while you experiment elsewhere.
