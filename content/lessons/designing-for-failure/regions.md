---
title: A second region is a second system, so know which failure you are buying it for
summary: Choose between one region, a passive copy and several active ones by the data problem and the bill, not by the diagram.
level: expert
minutes: 10
verified: 2026-12-31
terms: [region, multi-region, active-passive, active-active, evacuation, write partitioning]
models: [one-way-door, count-the-pagers]
check:
  - q: Two regions both serve traffic, and each must be able to carry everything if the other fails. What capacity do you run, as a share of peak?
    options: ["100%", "150%", "200%", "300%"]
    answer: 2
    why: Each must hold the whole peak. With three regions, two must hold it between them, which is 150%.
  - q: Writes are replicated synchronously to a region 70 ms away. A checkout makes five writes one after another. What does that add?
    options: ["About 70 ms", "About 140 ms", "Nothing, if reads are local", "About 350 ms"]
    answer: 3
    why: Each commit waits a full round trip. Five in sequence cost five of them.
  - q: Two regions accept writes for the same account while the link between them is down. What must have been decided beforehand?
    options: ["Which region has the faster disks", "How conflicts are prevented or settled", "How long the DNS records are cached", "What the autoscaling minimum should be"]
    answer: 1
    why: Both copies changed. Either one region owns each record, or a rule picks a winner and you accept that the other write is lost.
sources:
  - title: "AWS: Disaster recovery options in the cloud"
    url: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
    note: Strategies, write global, write local and write partitioned, data plane failover
  - title: "AWS: Fault isolation boundaries, global services"
    url: https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/global-services.html
    note: Global services whose control plane sits in one region
  - title: "Amazon Route 53: Accelerated recovery for public DNS records"
    url: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/accelerated-recovery.html
    note: The opt-in standby control plane and its 60 minute target
  - title: "Amazon Builders' Library: Static stability using Availability Zones"
    url: https://builder.aws.com/content/3K9SiqiJ369TGkkGzqPM95BuYWI/static-stability-using-availability-zones
    note: What zones already give you
---
Zones in one region already survive a dead machine, rack or data centre. A second region is for something larger: a region-wide failure, a bad change to a regional service, a law about where data lives, or users a long way off. Each of those leads to a different design, and "we want to be safe" leads to none.

```predict
q: You copy your app servers to a second region and leave the only database in the first. The first region goes down. What works in the second?
options: ["Everything, just more slowly", "Very little that touches the data", "Reads and writes, from the app cache", "Sign-ups from new customers only"]
answer: 1
why: Stateless servers are the easy part to copy. Where the data is, and which copy may be written, decides what a second region is worth.
```

## Three shapes

- **Passive:** one region serves. The other holds replicated data and some or all of the infrastructure, waiting. How warm you keep it sets how long recovery takes, which [choosing a strategy](/learn/recovery/choosing-a-strategy) covers.
- **Active, one writer:** all regions serve reads, writes go to one. Fast reads everywhere, and a promotion when the writing region fails.
- **Active, many writers:** either partitioned, where each customer has a home region, or written anywhere with a conflict rule such as last writer wins.

Partitioning by customer is usually the sane way to be active in two places. A conflict cannot happen to data only one region may write. With last writer wins, one of two conflicting writes disappears without an error.

## Physics and the bill

Distance costs time. Replicate asynchronously and you can lose the last moments of writes. Replicate synchronously and each commit waits a round trip: at 70 ms, five sequential writes add 350 ms. [Choosing your data loss](/learn/databases/choosing-your-data-loss) is this choice.

Capacity, for surviving the loss of one region without launching anything: two regions 200% of peak, three 150%. Add data transfer between them, a second set of every managed service, and the work of keeping config, quotas and certificates in step.

Try [the failover lab](/labs/failover) to see what a distant copy does to commit time and loss.

## Evacuation

Moving traffic out is the plan, so it must not depend on the region you are leaving. Check where your tools run. In AWS, the control planes for IAM and for Route 53 records live in us-east-1, so creating or changing those during an incident may not work. (Route 53 offers an opt-in standby for public zones with a 60 minute recovery target, which you must enable beforehand.) Prepare records and roles in advance, and switch with something that acts in the data plane, such as health checks. [Deciding to fail over](/learn/recovery/deciding-to-fail-over) covers who calls it.

```size
small: One region, several zones, backups copied to a second region and account. Write down how long a rebuild takes, after timing it.
medium: A passive second region only for what the business says cannot wait, with infrastructure in code and a rehearsed switch twice a year.
large: Active in several regions with home-region partitioning, capacity to absorb one, and routine drains that prove it.
```

## Where it still bites

A passive region rots. Versions drift, quotas are too low, a certificate expires, and you find out on the day. Traffic is the only honest test. Active designs rot less and fail in stranger ways: a bad release or bad data replicates everywhere, so a second region does nothing against it. Failing back is often harder than failing over.

## When to ignore all this and stay in one region

Most products should. If a few hours of outage once in several years costs less than the permanent price above, keep one region, copy the backups away, and say so to whoever asks. It is a decision, and it deserves to be written down.
