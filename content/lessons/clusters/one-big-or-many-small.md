---
title: Every cluster you add is one more thing to upgrade
summary: Decide where to split a fleet by blast radius and cost the overhead before you create the tenth cluster.
level: design
minutes: 9
verified: 2026-12-31
terms: [fleet, Cluster API, management cluster, blast radius, multi-cluster]
models: [blast-radius, count-the-pagers]
check:
  - q: A company has one large production cluster. A bad admission webhook takes down all services. What would a second cluster have changed?
    options: ["Nothing, since both clusters run the same software", "Services there stay up, if changes reach one cluster at a time", "The second cluster would have validated the webhook", "Neither cluster would ever need an upgrade window"]
    answer: 1
    why: The wall only helps if changes do not land everywhere at once. A second cluster fed by the same pipeline at the same instant fails together.
  - q: Which is a good reason to split a cluster?
    options: ["The cluster has reached about forty nodes", "Each team would like to have one of its own", "Production and experiments must not share a failure or upgrade", "Namespaces make the API noticeably slower"]
    answer: 2
    why: Split for blast radius, compliance, region or hardware. Size alone is far below the published limits.
  - q: What becomes critical once you manage clusters with Cluster API?
    options: ["The management cluster", "The newest workload cluster", "The CLI version", "The image registry only"]
    answer: 0
    why: It holds the description of every cluster and runs the controllers that create and change them. Back it up and limit access.
sources:
  - title: "Kubernetes: Considerations for large clusters"
    url: https://kubernetes.io/docs/setup/best-practices/cluster-large/
    note: Published limits of 5,000 nodes and 150,000 pods
  - title: "Cluster API: Introduction"
    url: https://cluster-api.sigs.k8s.io/introduction
    note: Declarative creation, upgrade and deletion of clusters
  - title: "Cluster API: Concepts"
    url: https://cluster-api.sigs.k8s.io/user/concepts
    note: Management cluster, machines replaced rather than changed
  - title: "Amazon EKS pricing"
    url: https://aws.amazon.com/eks/pricing/
    note: Per cluster fee
---
Kubernetes is designed for 5,000 nodes and 150,000 pods. Almost nobody splits a cluster because it is full. They split so that one mistake cannot reach everything, and then pay for that on every working day.

```predict
q: You run eight add-ons per cluster and each needs two updates a year. How many add-on updates a year does a fleet of 15 clusters create?
options: ["16", "30", "120", "240"]
answer: 3
why: 15 clusters x 8 add-ons x 2 updates is 240, about one every working day. Without automation that is somebody's job.
```

## The trade

| Few large clusters | Many small clusters |
|---|---|
| Better packing, less idle capacity | Each carries its own system overhead |
| One place for policy and monitoring | Policy must be copied and kept in step |
| A bad change or upgrade hits everyone | Upgrade one, watch, then the rest |
| Shared definitions force agreement | Teams and versions can differ |

A reasonable default is one cluster per environment per region, so that test and production never share a fate. Split further for a named reason: regulated data, untrusted tenants, special hardware, or a limit on how many customers one failure may reach.

## What a fleet needs

Before the third cluster, have these: clusters created from code; add-ons and policy delivered by [GitOps](/learn/safe-delivery/gitops) from one repository; central metrics and logs that name the cluster; an inventory with version and owner; and upgrades in waves, not all at once.

**Cluster API** treats clusters as Kubernetes objects. A management cluster holds `Cluster`, `Machine` and control plane resources, and provider controllers make real infrastructure match. Machines are replaced, not edited. It is worth it when you create and upgrade clusters often, especially on your own virtualisation. For three clusters on one cloud, the Terraform you already have may be simpler.

The management cluster is now the most important one you own. If it is down, workload clusters keep running, but you cannot change their machines through it. Back it up.

## The overhead sum

On EKS, the fee alone is about $73 a month per cluster, so 15 clusters are about $1,100. The larger costs are system pods that sit mostly idle, a load balancer or two, and people. Multiply node hours of your add-ons by the number of clusters before deciding that a cluster per team is free.

```size
small: One cluster, or two if production deserves its own. There is no fleet to manage.
medium: Test and production, perhaps per region, all built from the same code. Upgrade test first and wait a week.
large: Treat clusters as identical cells with limits on size. Waves, automated health gates, a management cluster or provider fleet tools, and a team that owns them.
```

## Where it still bites

Identical clusters drift the moment someone fixes one by hand. Shared dependencies defeat the split: one DNS zone, one registry, one identity provider or one Git repository that pushes to all at once. Calls between clusters need service discovery, certificates and network paths that a single cluster gave you free.

## When to ignore this

If a few hours of total outage costs little and one team runs everything, one cluster with tidy namespaces is fine. Keep the ability to build a second from code, and you can change your mind later.
