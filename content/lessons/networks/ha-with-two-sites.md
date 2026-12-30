---
title: Two sites cannot tell a dead partner from a cut cable
summary: Add a witness in a third place or make failover a human decision, fence before you promote, and list what stays single.
level: expert
minutes: 11
verified: 2026-12-31
terms: [quorum, witness, fencing, split brain, failover IP, second site, single point of failure]
models: [blast-radius, static-stability, one-way-door]
check:
  - q: A cluster has two nodes in site A and two in site B. The link between the sites fails. What happens with majority quorum?
    options: ["Site A carries on as the older side", "Neither side has a majority and both stop", "Both sides carry on independently", "The newest node is elected leader"]
    answer: 1
    why: Four members need three. An even split gives each side two. A fifth vote in a third place lets one side win.
  - q: Why fence the old primary before promoting the standby?
    options: ["To speed up replication", "Silence does not prove it has stopped writing", "To free its IP address", "To stop it sending alerts"]
    answer: 1
    why: A node you cannot reach may still be serving clients who can. Power it off or cut its access first, or accept two sets of data.
  - q: Workloads run on your own servers, but the service that tells the edge where to route them runs in one cloud account. That account is suspended. What happens?
    options: ["Nothing, the servers are yours", "Traffic fails once the cached routes expire", "The edge switches to another cloud by itself", "Only new deployments are affected"]
    answer: 1
    why: The data plane keeps working on cached answers for a while, then has nothing to work from. Where the control plane lives is part of your failure domain.
sources:
  - title: "etcd FAQ"
    url: https://etcd.io/docs/v3.6/faq/
    note: Majority quorum and why odd member counts
  - title: "Proxmox VE: Cluster manager"
    url: https://pve.proxmox.com/pve-docs/chapter-pvecm.html
    note: QDevice as a third vote and latency needs of cluster traffic
  - title: "Pacemaker Explained: Fencing"
    url: https://clusterlabs.org/projects/pacemaker/doc/3.0/Pacemaker_Explained/html/fencing.html
    note: What fencing is and why silence is not safety
  - title: "Hetzner: Failover IP"
    url: https://docs.hetzner.com/robot/dedicated-server/ip/failover/
    note: Switching between servers through the API takes 90 to 110 seconds
  - title: "Cloudflare: Post mortem on the control plane and analytics outage"
    url: https://blog.cloudflare.com/post-mortem-on-cloudflare-control-plane-and-analytics-outage/
    note: Loss of one data centre in November 2023 and services that still depended on it
  - title: "Railway: Incident report, May 19, 2026"
    url: https://blog.railway.com/p/incident-report-may-19-2026-gcp-account-outage
    note: A suspended cloud account took down routing to workloads elsewhere
---
The second site feels like the finish line. It brings a new problem: when the link between the two goes quiet, each side sees the same thing. The other one is gone. One of them is wrong.

```predict
q: Site B stops hearing from site A. An automatic script promotes B's database. What must be true for this to be safe?
options: ["B's clock is accurate", "A is known to have stopped accepting writes", "B has the latest backup", "The link is down for more than a minute"]
answer: 1
why: If A is alive and serving customers, promoting B creates two databases that both take orders. Time passing does not prove A is dead.
```

## Three votes, three places

Systems that agree by majority need more than half the votes. With `n` members that is `n/2 + 1`, rounded down, so 3 members survive 1 loss, 5 survive 2, and 4 survive only 1.

Two sites cannot hold a majority that survives either one. A **witness** is a third vote in a third place that holds no data: a small rented server, or Proxmox's QDevice. It must not share power, network provider or account with either site. Try the numbers in [the quorum lab](/labs/quorum).

Quorum traffic is sensitive to delay. Proxmox's cluster protocol wants consistently low latency, so two cities usually means two clusters with replication between them, not one stretched cluster.

## Fence, then promote

**Fencing** makes sure the old primary cannot act: cut its power through the management controller or a switched socket, or revoke its storage or network access. Across sites, the path you would use to fence is often the path that just failed. That is the honest argument for a human decision.

A sound design for two sites is a fully scripted failover that a person starts: check what the other side is doing from a third point, fence, promote, move traffic. The [failover lab](/labs/failover) shows what each choice loses, and [deciding to fail over](/learn/recovery/deciding-to-fail-over) covers who decides.

## Moving the traffic

| Method | Reach | Speed and catch |
|---|---|---|
| VRRP or ARP | One LAN | Seconds. Does not cross sites |
| Provider failover IP | One provider | Hetzner quotes 90 to 110 seconds, and your script must call the API |
| BGP announcement | Your own address space | Fast, needs routers and skill |
| DNS change | Anywhere | Minutes, and [some clients never notice](/learn/designing-for-failure/dns-as-infrastructure) |

## What you cannot make redundant

Some things stay single however much you buy. List them and decide for each:

- The domain name and the registrar account.
- The provider account that can suspend everything at once.
- The source of configuration that both sites follow, so one bad change reaches both.
- The people who know how.

In November 2023 Cloudflare lost a data centre that its high availability design was meant to survive. Some services had never joined that design, and their logging lived only there.

In May 2026 Google Cloud suspended Railway's account. Workloads on Railway's own hardware stayed up, and became unreachable when the edge's cached routes, filled from Google Cloud, expired. The outage lasted about eight hours.

The test is to switch a whole site off, including the services nobody listed.

```size
small: One site, and a tested restore to somewhere else. A second site is not your next step.
medium: A warm standby in another place, asynchronous replication, a scripted failover a person starts, rehearsed twice a year.
large: Three failure domains for anything that elects a leader, control planes spread too, and regular exercises that take a site away without warning the services.
```

## Where it still bites

Asynchronous replication loses the last moments of writes at failover. Say how many seconds the business accepts, and measure the lag.

Failing back is harder than failing over. The old site has writes the new one lacks, or the reverse. Plan the reconciliation before you need it.

A standby that takes no traffic rots. Send it real work, or test it often.

## When to skip it

If a day of downtime once in several years costs less than running two sites, run one and spend the money on [recovery](/learn/recovery/choosing-a-strategy).
