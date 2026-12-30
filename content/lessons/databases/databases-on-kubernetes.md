---
title: Kubernetes can run your database. It cannot be your DBA
summary: Decide between a managed service, plain machines and an operator, and check what a node drain and a bad disk do.
level: design
minutes: 9
verified: 2026-12-31
applies: CloudNativePG 1.30, Strimzi 1.x
terms: [operator, cloudnativepg, strimzi, statefulset, local storage, managed database, pod disruption budget]
models: [count-the-pagers, smallest-version]
check:
  - q: A team runs one PostgreSQL pod with a StatefulSet and a cloud volume, and calls it highly available. What is missing?
    options: ["A replica and a promoter", "A larger volume", "A service mesh", "A higher CPU limit"]
    answer: 0
    why: A StatefulSet gives a stable name and volume. It knows nothing about replication or promotion.
  - q: You use local NVMe disks for database pods. A node is lost. What protects the data?
    options: ["The PersistentVolumeClaim", "Replicas and outside backups", "The scheduler", "The container image"]
    answer: 1
    why: A local volume dies with its node. Replication and backups do all the durability work.
  - q: When is a managed database usually the better choice?
    options: ["When the team is small and lacks database experience", "When you need a custom extension it does not offer", "When the data must stay on your own hardware", "When you run thousands of identical databases"]
    answer: 0
    why: A managed service buys backups, patching and failover. The other cases are common reasons to run it yourself.
sources:
  - title: "CloudNativePG documentation: Custom pod controller"
    url: https://cloudnative-pg.io/docs/1.30/controller/
    note: Why it manages pods and volumes itself
  - title: "CloudNativePG documentation: Instance manager"
    url: https://cloudnative-pg.io/docs/1.30/instance_manager/
    note: Probes and the isolation check for a cut-off primary
  - title: "CloudNativePG documentation: Storage"
    url: https://cloudnative-pg.io/docs/1.30/storage/
    note: Volumes per instance and a separate volume for WAL
  - title: "CNCF: CloudNativePG becomes a CNCF incubating project"
    url: https://www.cncf.io/blog/2026/11/10/cloudnativepg-becomes-a-cncf-incubating-project/
    note: Project status in November 2026
  - title: "Strimzi: What is new in Strimzi 1.0.0"
    url: https://strimzi.io/blog/2026/04/28/what-is-new-in-strimzi-1.0.0/
    note: The Kafka operator's state in 2026
---
The old answer was "never run a database on Kubernetes". It is out of date. Mature operators now handle bootstrap, replication, failover, backup and upgrades. CloudNativePG, for PostgreSQL, became a CNCF incubating project in November 2026, and Strimzi does the same job for Kafka.

What an operator cannot do is know that your query is bad, your restore is untested or your disk is too slow. Someone still has to.

```predict
q: You drain a node that holds the primary of an operator-managed PostgreSQL cluster. What should you expect?
options: ["Nothing, Kubernetes moves it live", "A switchover to a replica, with a short break in writes", "Data loss on the primary"]
answer: 1
why: Processes are not moved live. A good operator promotes a replica first. Connections drop and clients must reconnect.
```

## What the platform gives, and what it does not

A StatefulSet gives each pod a stable identity and its own volume. That is all. It does not know which pod is primary. An operator is a control loop that does.

CloudNativePG does not use StatefulSets. It manages pods and volumes itself. It also has an isolation check: a primary that can reach neither the API server nor any other instance fails its liveness probe and is restarted.

A minimal cluster:

```yaml
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata:
  name: tiffin
spec:
  instances: 3
  storage:
    size: 100Gi
  walStorage:
    size: 20Gi
```

This is not production ready. It has no backups, resource requests or zone spread. Add all three before real data.

## Storage decides most of it

| Storage | Good | Cost |
|---|---|---|
| Local NVMe | lowest latency | data dies with the node; rebuilds copy everything |
| Network block volume | reattaches elsewhere in the zone | slower syncs; zonal |
| Replicated storage under a replicated database | survives more | every write copied several times over |

Pick one layer to do the replication, usually the database. Measure sync latency on the class you will use, with [the fio test](/learn/linux/disks-and-fsync).

## Choose

| Choose | When |
|---|---|
| Managed service | you have no database specialist and the service meets your needs |
| Virtual machines | a few important databases and people who know Linux better than Kubernetes |
| Operator on Kubernetes | you already run clusters well and need many databases, portability or your own hardware |

Managed does not remove schema design, query cost, connection limits, restore testing or accidental deletes.

```size
small: Managed. If you cannot, one PostgreSQL on a plain server with backups is easier to understand than an operator.
medium: Managed, unless cost, location or extensions rule it out. An operator only if the team already operates Kubernetes confidently.
large: An operator can be the best way to run hundreds of databases alike. Give databases their own node pool or cluster and a named team.
```

## Where it still bites

A cluster upgrade drains every node, so it fails your database over several times in one afternoon. Set a PodDisruptionBudget, spread instances across zones, and practise the drain. Deleting a namespace can delete volumes too, so check the reclaim policy and keep backups outside the cluster. Operators are privileged software with their own security fixes and upgrades.

## When to ignore this

For preview environments, tests and your [home lab](/learn/home-lab/the-lab-stack), run the database in the cluster and throw it away. Nothing is at stake, and you learn how it behaves.
