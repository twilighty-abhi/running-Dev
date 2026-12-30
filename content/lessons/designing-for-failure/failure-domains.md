---
title: Two copies help only if they cannot break for the same reason
summary: Work out what your system can promise from its dependencies, and find what your redundant parts still share.
level: design
minutes: 9
verified: 2026-12-31
terms: [availability, blast radius, redundancy, single point of failure]
models: [blast-radius, numbers-before-opinions]
check:
  - q: Your checkout needs five services, each available 99.9% of the time, and cannot work without any of them. What is the best availability checkout can expect from them?
    options: ["About 99.9%", "About 99.5%", "About 99.99%", "About 99%"]
    answer: 1
    why: Hard dependencies multiply. 0.999 five times over is 0.995, which is 3.6 hours a month against 43 minutes. Your own code and servers only take it lower.
  - q: You run two app servers in two zones. Both read one config file that a job rewrites every minute. What does the second zone protect you from?
    options: ["A bad config file, if one zone reads it late", "Any single failure, including a bad config", "A machine or zone failing, not a bad file", "Nothing, since both share one job"]
    answer: 2
    why: The zones are separate for power and hardware. The config is shared, so a bad file reaches both within a minute.
  - q: A team wants to turn a recommendations call, which sometimes fails, into something checkout can live without. What does that change?
    options: ["It removes the service from the availability product", "It makes the recommendations service more reliable", "Nothing, because it is still called", "It doubles the number of failure domains"]
    answer: 0
    why: Only hard dependencies multiply into your availability. If checkout completes without the answer, that service no longer sets your ceiling, provided a slow or missing answer is cut off quickly.
sources:
  - title: "AWS Well-Architected, Reliability pillar: Availability"
    url: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/availability.html
    note: Availability of hard dependencies and of redundant components
  - title: "Amazon Builders' Library: Static stability using Availability Zones"
    url: https://builder.aws.com/content/3K9SiqiJ369TGkkGzqPM95BuYWI/static-stability-using-availability-zones
    note: What zones are separated from, and keeping dependencies inside a zone
  - title: "Google Cloud: Details of the GCVE incident affecting UniSuper"
    url: https://cloud.google.com/blog/products/infrastructure/details-of-google-cloud-gcve-incident
    note: One private cloud across two zones deleted by one provisioning default
---
A second server protects you from the first server dying. It does nothing about the things both servers share: the database, the config, the deploy pipeline, the account they live in. Most large outages arrive through one of those.

So the question to ask about any redundant pair is not "do we have two?". It is "what can take out both?".

```predict
q: Your service runs on servers you keep at 99.99% available. It cannot answer without two other services, each also 99.99%. What can you promise?
options: ["99.99%", "About 99.97%", "99.999999%", "About 99.9%"]
answer: 1
why: Each hard dependency multiplies in. 0.9999 x 0.9999 x 0.9999 = 0.9997, about 13 minutes of failure a month against 4 for any one part alone.
```

## In a chain, availability multiplies down

A hard dependency is one you cannot work without. Put them in a chain and the best you can offer is the product:

`availability = yours x dependency 1 x dependency 2 x ...`

| Parts in the chain, each 99.9% | Result | Failing per 30 days |
| --- | --- | --- |
| 1 | 99.9% | 43 minutes |
| 3 | 99.7% | 2.2 hours |
| 6 | 99.4% | 4.3 hours |

This assumes the parts fail at different times, so treat it as a planning figure and not a forecast. The direction is what matters: every hard dependency you add spends some of your budget, including the small internal service nobody lists.

The cheapest way to improve the number is usually to make a dependency soft. If checkout can finish without the loyalty points, that service drops out of the sum. That is a code change, not a second copy.

## Side by side, unavailability multiplies

With two independent copies, both must fail. Two copies at 99% are each down 1% of the time, so together 1% x 1% = 0.01%, which is 99.99%.

The whole result hangs on the word "independent". If one time in a thousand something takes out both copies together, you are capped near 99.9% however good the arithmetic looked. The shared cause, not the individual failure rate, sets the ceiling.

## Name what is shared

Go up the ladder and ask at each rung what your two copies have in common: process, machine, rack, zone, region, provider, account. Then ask about the things that are not places: a config feed, a schema, a certificate, a DNS zone, an identity service, a feature flag, one person's admin credential.

In May 2024 Google Cloud reported that a private cloud belonging to UniSuper, an Australian pension fund, had been deleted. It spanned two zones. A parameter left blank when it was provisioned had given it a one-year term, and at the end of the year the system deleted it. Two zones did not help, because the thing that failed sat above both. Backups held outside that private cloud were, in Google's words, instrumental in the restore.

```scene
caption: Two zones give two copies of the servers, and one of everything drawn above them.
nodes:
  cfg: { k: control, at: [6, 2], n: Config feed, s: hot }
  a: { k: server, at: [2, 9], n: Zone A }
  b: { k: server, at: [10, 9], n: Zone B }
  db: { k: db, at: [6, 14], n: One database }
links: [[cfg, a, bad], [cfg, b, bad], [a, db], [b, db]]
```

## Blast radius

For each shared thing, write down who is affected when it breaks. That list is its blast radius. You shrink it with walls: separate accounts for production, a config change that reaches one zone first, a database per group of customers. [Cells](/learn/designing-for-failure/cells-and-shuffle-sharding) take this to its conclusion.

```size
small: One region, one database with tested backups. Keep the backups in a different account. Spend nothing else on redundancy.
medium: Two or three zones, a database standby in another zone, config and deploys that reach one zone before the rest. Write the list of shared things, one page.
large: Zone-local call paths for the services everything depends on, and more than one unit of capacity and control, so a bad change stops partway.
```

## Where it still bites

Zones are built to fail separately for power, cooling and network. Your software is not. A bad release, a full disk caused by a log format, or a leap in traffic hits every zone at once. And a service that looks zonal can call a regional one underneath. If a request crosses zones at every hop, then with one of three zones sick it must be lucky at each hop: 2/3 x 2/3 = 4/9 for two hops.

## When to ignore this

If an hour of downtime costs you less than a week of engineering, a single machine with good backups is a reasonable design. Say so out loud, and spend the effort on [restoring quickly](/learn/recovery/restore-arithmetic). Redundancy you never test adds parts without adding availability.
