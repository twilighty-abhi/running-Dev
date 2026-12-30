---
title: Accounts allocate cost better than tags ever will
summary: Lay out accounts and a few tags so that every large line has an owner, and share the rest by a published rule.
level: design
minutes: 8
verified: 2026-12-31
terms: [allocation, cost allocation tags, showback, chargeback, shared cost, unallocated]
models: [blast-radius]
check:
  - q: You add an owner tag to everything today. What does last month's report show for it?
    options: ["The owner of every resource", "Nothing until backfilled", "Only compute", "An estimate by service"]
    answer: 1
    why: In AWS a tag key must be activated as a cost allocation tag, and past months need a backfill request.
  - q: A shared cluster costs $20,000 and is $6,000 idle. Which rule most helps behaviour?
    options: ["Split the whole bill evenly", "Teams pay requests, platform owns idle", "Charge nothing", "Charge the largest team"]
    answer: 1
    why: Teams control their requests. The platform team controls packing and headroom. Each sees what they can change.
  - q: Why start with showback before chargeback?
    options: ["It is required by law", "Teams would argue about the rule", "Chargeback cannot use tags", "Showback is cheaper to run"]
    answer: 1
    why: Once money moves, flaws in the allocation are fought over. Let teams see and correct the numbers first.
sources:
  - title: "AWS Billing: cost allocation tags"
    url: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
    note: Tags must be activated, and can take up to 24 hours to appear
  - title: "AWS Billing: backfill cost allocation tags"
    url: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-allocation-backfill.html
    note: Backfill reaches back up to 12 months
  - title: "OpenCost specification"
    url: https://opencost.io/docs/specification/
    note: Splitting cluster cost into workload, idle and overhead
  - title: "FinOps Foundation: FinOps Framework"
    url: https://www.finops.org/framework/
    note: Allocation, invoicing and chargeback as capabilities
---
Allocation answers one question: who can change this line? An account, project or subscription answers it for every charge inside it, including the ones that cannot be tagged. A tag answers it only where someone remembered.

```predict
q: A company has one cloud account for everything and a tagging policy. About what will happen after a year?
options: ["Every line is owned", "Much stays untagged", "Tags apply themselves", "The bill falls"]
answer: 1
why: Some charges, such as traffic and support, have no resource to tag, and reminders decay. Structure catches what discipline misses.
```

## Structure first

Give each team and environment its own account or project. The bill splits itself, and you also get separate quotas and a wall around mistakes. A sandbox account can have a hard limit that production must not.

## Then a short tag list

Four keys that are enforced beat fifteen that are suggested: `owner`, `service`, `environment`, `cost-centre`. Refuse resources without them at creation time with [policy as code](/learn/infrastructure/policy-as-code). A weekly report of untagged things does not work for long.

In AWS, activate each key as a cost allocation tag in the billing console. A new key can take up to 24 hours to appear. Past months show it only after a backfill, which reaches back up to 12 months.

## The shared part

Clusters, networking, observability, support plans and discounts belong to nobody by default. Pick a rule for each and write it down:

| Rule | Use when |
|---|---|
| In proportion to direct spend | support charges, simple cases |
| By a usage driver (CPU requested, GB, requests) | clusters, data platforms |
| Even split | small fixed costs |
| Central budget | things teams cannot influence |

Keep an **unallocated** line and publish it. Driving it down is the work. Spreading it silently makes every number suspect.

For Kubernetes, the bill shows nodes and teams own pods. OpenCost splits node cost into workload cost, idle and overhead, charging a workload for the larger of what it requested and what it used.

Decide what teams see for discounts. If they see list price minus a central discount, their numbers jump when the portfolio changes. List price is steadier, with the discount reported centrally.

## Showback, then chargeback

Show teams their cost for a few months and fix what they dispute. Move money only if the organisation budgets that way. Chargeback gets attention, and it also gets arguments about the rule.

```size
small: One account for production, one for everything else. No tags beyond a name. The owner is you.
medium: An account per environment, the four tags enforced in your infrastructure code, a monthly look by service.
large: An account per team per environment, policy at creation, shared cost rules agreed with finance, and an owner for the unallocated line.
```

## Where it still bites

Cross-zone traffic, NAT processing and log ingestion land on whoever owns the network or the platform, though another team caused them. You need usage data from flow logs or the logging system to pass them on, and that is real work. Do it only for lines large enough to matter.

## When to ignore this lesson

A single team with a single product needs no allocation. Splitting a $2,000 bill between two squads is a meeting that costs more than the answer is worth.
