---
title: Count failure domains before you count control plane nodes
summary: Choose three or five members and where they live, so that one rack, zone or room can fail.
level: design
minutes: 9
verified: 2026-12-31
applies: etcd 3.6
terms: [failure domain, quorum, stacked etcd, external etcd, witness, two-zone]
models: [blast-radius, numbers-before-opinions]
check:
  - q: You have two server rooms and five control plane nodes, three in room A and two in room B. Room A loses power. What happens?
    options: ["Room B elects a leader and carries on", "Writes stop, because two of five is not a majority", "Both rooms keep accepting writes", "The load balancer promotes room B"]
    answer: 1
    why: Quorum of five is three. Whatever the split, the room holding the majority is the room you cannot afford to lose.
  - q: When is external etcd worth its extra machines?
    options: ["Whenever the cluster serves paying customers", "When etcd needs its own disks, or API load must not disturb it", "When there are only two zones to work with", "When you would like to stop taking snapshots"]
    answer: 1
    why: It separates the failure and resource fate of etcd and the API servers. It doubles the hosts and adds a system to run, and it does nothing about two zones.
  - q: Why run five members instead of three?
    options: ["Writes get faster", "One can be down for maintenance and another can still fail", "Four failures can be tolerated", "Each zone then needs no load balancer"]
    answer: 1
    why: Five tolerates two failures. With three, the cluster has no margin during every upgrade or repair.
sources:
  - title: "etcd FAQ"
    url: https://etcd.io/docs/v3.6/faq/
    note: Majority, odd sizes, maximum size and cross data centre latency
  - title: "etcd: Tuning"
    url: https://etcd.io/docs/v3.6/tuning/
    note: Heartbeat and election timeouts for high latency links
  - title: "Kubernetes: Options for highly available topology"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/ha-topology/
    note: Stacked and external etcd, and their host counts
  - title: "Kubernetes: Considerations for large clusters"
    url: https://kubernetes.io/docs/setup/best-practices/cluster-large/
    note: Control plane instances per failure zone
---
Three control plane nodes on one power strip are one control plane node with extra steps. The count matters only after you know what can fail together: a host, a rack, a storage array, a room, a zone.

[etcd and quorum](/learn/kubernetes/etcd-and-quorum) covers why a majority is needed and why even numbers buy nothing. This lesson is about where to put the members.

```predict
q: Your company has two data centres and wants the cluster to survive losing either. Which layout does that?
options: ["Two members in each", "Three in one and two in the other", "One in each plus one in a third location", "Four in each"]
answer: 2
why: With only two sites, one must hold at least half, and losing it stops the other. A third place, even a small one, breaks the tie.
```

## The arithmetic, and its weak point

Suppose each member is down 1% of the time, independently. A three-member cluster loses quorum when two or more are down: about 0.030% of the time, or 2.6 hours a year. Four members, needing three, come to 0.059%, twice as bad. Five come to 0.001%, about 5 minutes a year.

Do not quote those figures to anyone. "Independently" is the part that is false. A shared disk array, one bad config pushed to all, or one upgrade run everywhere takes every member at once. The sum tells you why the count is odd. Placement tells you whether the count means anything.

## Placement

| Sites available | Layout | Survives losing |
|---|---|---|
| One room | 3 on separate hosts, power feeds and switches | A host, a feed or a switch |
| Three zones | 1 + 1 + 1, or 2 + 2 + 1 | Any one zone |
| Two sites and a small third | 1 + 1 + 1, or 2 + 2 + 1 | Any one site |
| Two sites only | The majority in one | Only the minority site |

The third place can be modest: one etcd member, or one control plane node, on a small cloud machine. It still needs a fast disk and a link whose delay etcd can live with. Latency is paid on writes, because a majority must answer. On slow links, raise the heartbeat interval towards the round trip time and the election timeout to at least ten times it, the same on every member.

For two sites with no third place, do not stretch one cluster. Run a cluster in each and move traffic between them. [Two zones and five members](/incidents/two-zones-five-members) walks through that choice, and the [quorum lab](/labs/quorum) lets you pull each plug.

## Stacked or external

**Stacked**, the kubeadm default, puts an etcd member on each control plane node. Three hosts minimum. Losing a host loses an API server and a member together.

**External** puts etcd on its own hosts. Six minimum. Each layer can fail, be sized and be upgraded on its own, and you now operate etcd directly with its own certificates.

Start stacked, on dedicated SSDs. Move to external when you have measured a reason: etcd latency that follows API server load, or a size where separate hardware is clearly worth it.

## Three or five

Three survives one failure. The cost is that during an upgrade or a repair you have none left. Five survives a second failure while one is down, at the price of two more machines and slightly slower writes. If replacing a dead node takes you an hour, three is fine. If it takes a purchase order and two weeks, take five.

```size
small: One member. A dead machine is a restore, so make the restore good. Three members in one room if you already have the hosts.
medium: Three stacked members across three zones. In a cloud, ask for a regional or multi-zone control plane and check what it says it survives.
large: Five members across three zones, 2 + 2 + 1, one change at a time. External etcd if measurements call for it.
```

## Where it still bites

Surviving the control plane is half the job. The workloads need room too. If three zones run at 80% and one disappears, there is nowhere for its pods to go, and the healthy control plane can only mark them Pending. Also check what else sits in one zone: the registry, DNS, the load balancer, the volume your database is on.

## When to ignore this

On a managed service with a zone-redundant control plane, the provider has done the placement. Your job is nodes and workloads across zones. And if an hour without deploys costs you nothing, know that running pods [carry on](/learn/clusters/when-the-control-plane-is-gone) and spend the money elsewhere.
