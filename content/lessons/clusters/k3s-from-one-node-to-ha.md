---
title: K3s goes from one server to three with a flag, not a rebuild
summary: Build a three-server K3s cluster with embedded etcd, a fixed address and backups you could restore from.
level: design
minutes: 11
verified: 2026-12-31
applies: K3s v1.37.4+k3s1
terms: [K3s, embedded etcd, SQLite, Kine, cluster-init, agent, server, token]
models: [smallest-version, one-way-door]
check:
  - q: A single K3s server uses the default SQLite. The shop now needs it to survive a dead machine. What is the first step?
    options: ["Reinstall all nodes", "Restart that server with cluster-init to move to etcd", "Join a second server to SQLite", "Copy the database file to a new node nightly"]
    answer: 1
    why: Restarting with cluster-init converts SQLite to embedded etcd in place. SQLite itself cannot serve several servers. Take a copy of the database and token first.
  - q: You have etcd snapshots in object storage, and all three servers are lost. What else must you have kept?
    options: ["The kubelet logs", "The server token", "The agents' disks", "The old server hostnames"]
    answer: 1
    why: The token encrypts confidential data inside the datastore. K3s documents that a snapshot is unusable with a different token.
  - q: Two K3s servers with embedded etcd are running, and one dies. What can you change in the cluster?
    options: ["Everything, at half speed", "Only reads of the API", "Nothing, because one of two is not a majority", "Deployments but not nodes"]
    answer: 2
    why: Quorum of two is two. Two servers are less available than one, which is why the count is odd.
sources:
  - title: "K3s: High availability with embedded etcd"
    url: https://docs.k3s.io/datastore/ha-embedded
    note: cluster-init, joining, flags that must match, converting from SQLite
  - title: "K3s: Cluster datastore"
    url: https://docs.k3s.io/datastore
    note: SQLite, embedded etcd and external databases
  - title: "K3s: Requirements"
    url: https://docs.k3s.io/installation/requirements
    note: Ports, disks and server sizing
  - title: "K3s: etcd-snapshot"
    url: https://docs.k3s.io/cli/etcd-snapshot
    note: Schedule, retention, S3 upload and restore
  - title: "K3s: Architecture"
    url: https://docs.k3s.io/architecture
    note: Agent load balancer and node passwords
  - title: "K3s: Cluster load balancer"
    url: https://docs.k3s.io/datastore/cluster-loadbalancer
    note: A fixed address with HAProxy and keepalived or kube-vip
---
K3s packs the control plane, container runtime, network and a few add-ons into one binary. A single server is a complete cluster, and often the right one. Growing it to three servers that survive a failure takes a flag and two joins, as long as you make two decisions before you start: the address clients use, and where the backups go.

```predict
q: You install K3s on one machine with no options, then add a second machine as another server. What happens?
options: ["You now have high availability", "It cannot work, because the default datastore serves one server", "etcd is set up automatically", "The second server becomes a read replica"]
answer: 1
why: The default is embedded SQLite, and SQLite cannot be used with several servers. The first server has to move to embedded etcd or an external database.
```

## Pick the datastore

| Datastore | Servers | Use when |
|---|---|---|
| SQLite, the default | 1 | Rebuilding is cheaper than redundancy |
| Embedded etcd | 3 or more, odd | You want high availability. The usual answer |
| External PostgreSQL, MySQL, MariaDB or etcd | 2 or more | You already run a highly available database well |

With an external database, your database's availability becomes your cluster's. That is a good trade only if the database team is better than your etcd skills.

A K3s **server** runs the control plane and, by default, workloads. An **agent** only runs workloads.

## Before you install

Use machines with SSDs. etcd syncs to disk on every write, and the K3s documentation says SD cards and eMMC cannot carry it. Open TCP 6443 to all nodes, TCP 2379 and 2380 between servers, UDP 8472 between all nodes for the default network and TCP 10250 between nodes for metrics. Never expose 8472 to the internet.

Choose a DNS name for the API, such as `k3s.tiffin.internal`, that will later point at a [load balancer or virtual address](/learn/clusters/one-address-for-the-api).

## Three servers

Use a config file. It survives reinstalls, and it keeps the token out of your shell history. Make the token long and random, and store it in your password manager now.

On the first server, write `/etc/rancher/k3s/config.yaml`:

```yaml title="server 1"
token: replace-with-a-long-random-string
cluster-init: true
tls-san:
  - k3s.tiffin.internal
etcd-snapshot-schedule-cron: "0 * * * *"
etcd-snapshot-retention: 24
```

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_VERSION=v1.37.4+k3s1 sh -s - server
sudo k3s kubectl get nodes
```

Servers two and three get the same file, with `cluster-init` replaced by the address of the first:

```yaml title="servers 2 and 3"
token: replace-with-a-long-random-string
server: https://10.0.0.11:6443
tls-san:
  - k3s.tiffin.internal
etcd-snapshot-schedule-cron: "0 * * * *"
etcd-snapshot-retention: 24
```

Run the same install command, one server at a time. Check that all three show the `etcd` and `control-plane` roles before you continue. Agents then need only the token and the fixed name:

```yaml title="agents"
token: replace-with-a-long-random-string
server: https://k3s.tiffin.internal:6443
```

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_VERSION=v1.37.4+k3s1 sh -s - agent
```

Network ranges, cluster DNS settings, disabled components and secrets encryption must be identical on every server. Turn on `secrets-encryption: true` at the start if you want it.

## What the name is for

An agent connects to the server you name, then learns the addresses of all API servers and keeps its own local load balancer across them. So the fixed address matters most for joining nodes and for `kubectl`. By default an agent sends everything to one server until it fails. The December 2026 releases add `apiserver-lb-policy: weighted-random` to spread it.

## Backups

Embedded etcd snapshots itself at 00:00 and 12:00 and keeps five per server by default, which can lose twelve hours. The config above takes one an hour. Disk on the server you lose is not a backup, so add the `etcd-s3` settings to send copies elsewhere, and copy `/var/lib/rancher/k3s/server/token` somewhere safe. Restore is covered in [etcd care](/learn/clusters/etcd-care).

```size
small: One server with SQLite. Copy the database directory and token off the machine nightly, with K3s stopped or with a SQLite-aware copy.
medium: Three servers as above, on separate hardware, with agents for the workloads. A 2 CPU, 4 GB server is listed as enough for up to 350 agents under standard load.
large: Dedicated servers that run no workloads, more CPU and memory, or an external database. Join agents in batches of 50 or fewer.
```

## Where it still bites

One process means shared fate: a server short of memory takes the API, etcd and kubelet with it. The bundled ServiceLB opens ports on nodes and is not a floating address. Traefik's manifest is rewritten by K3s, so change it through a `HelmChartConfig`. A rebuilt node that reuses a name is refused until you delete the old node object.

Piping a script from the internet into a shell is fine in a lab. In production, pin the version as above and verify the release artefacts.

## When to ignore this

If losing the machine means reinstalling from a repository in minutes and nothing on it is unique, stay at one server. [Three machines](/labs/quorum) you do not watch are not safer than one you can rebuild.
