---
title: Have the spare capacity running before the day you need it
summary: Design so that a failure needs no new machines and no configuration changes to survive.
level: design
minutes: 10
verified: 2026-12-31
terms: [static stability, control plane, data plane, constant work, pre-provisioning]
models: [static-stability, numbers-before-opinions]
check:
  - q: You need 12 servers at peak and run across three zones. How many should run so that losing a zone needs no launches?
    options: ["12", "15", "18", "24"]
    answer: 2
    why: The two surviving zones must carry all 12, so 6 each, 18 in total. With 4 per zone you would have 8 left.
  - q: Which recovery action depends on the control plane?
    options: ["A running load balancer routing around failed targets", "A running server answering from data it already holds", "Launching new instances in another zone", "Reading from an existing database replica"]
    answer: 2
    why: Creating things needs the machinery that makes changes, which has more moving parts and is more likely to be impaired during a large failure.
  - q: A config agent fetches the file only when told it changed. A better design for resilience is which?
    options: ["Fetch on a timer and keep the last good copy", "Fetch once when the process first starts up", "Push each change to every host at one time", "Fetch only when an incident has been declared"]
    answer: 0
    why: The same work happens on calm days and bad ones, a missed update is repaired on the next pass, and a failed fetch leaves a working copy.
sources:
  - title: "Amazon Builders' Library: Static stability using Availability Zones"
    url: https://builder.aws.com/content/3K9SiqiJ369TGkkGzqPM95BuYWI/static-stability-using-availability-zones
    note: Control and data planes, 50% over-provisioning across three zones
  - title: "Amazon Builders' Library: Reliability, constant work, and a good cup of coffee"
    url: https://builder.aws.com/content/3F05oqNtNUWxHJ5r6L6I2HrH4rI/reliability-constant-work-and-a-good-cup-of-coffee
    note: Constant work in health checking and configuration
  - title: "AWS: Disaster recovery options in the cloud"
    url: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
    note: Preferring data plane operations during recovery
  - title: "AWS: Summary of the October 2025 us-east-1 disruption"
    url: https://aws.amazon.com/message/101925/
    note: Running instances stayed healthy while launches failed for hours
---
Many recovery plans read: when a zone fails, the autoscaler starts replacements. That plan asks the most complicated part of your platform to work during a large failure, together with image downloads, secrets, service discovery and everyone else in the region asking for machines at once.

A statically stable system does not ask. It keeps working with what it already has.

```predict
q: During the October 2025 us-east-1 disruption, what happened to EC2 instances that were already running?
options: ["They were restarted", "They stayed healthy, while launching new ones failed for hours", "They lost their disks", "They moved to another region automatically"]
answer: 1
why: AWS's summary says existing instances were not impacted. A design that needed new instances to recover was stuck until launches worked again.
```

## Two planes

The **control plane** changes things: create, resize, reconfigure, fail over. The **data plane** does the daily work: route packets, serve reads, run the processes already started. The data plane is simpler and built to a higher target. Your own system splits the same way: the deploy tool and admin API are control, the request path is data.

The rule that follows: recovery should use data plane actions only. A load balancer skipping dead targets is one. Creating a load balancer is not.

## The price, as a sum

With *n* zones and the need to survive losing one:

`total capacity = peak x n / (n - 1)`

| Zones | Run | If peak needs 12 servers |
| --- | --- | --- |
| 2 | 200% of peak | 24 |
| 3 | 150% | 18 |
| 4 | 133% | 16 |

With three zones each runs at two thirds of what it has been tested to carry. Amazon describes exactly this for its own stateless services. Check the [databases](/learn/databases/failover-and-split-brain) too: a standby already running in another zone is the stateful version of the same idea.

```scene
caption: Three zones with room to spare, so a lost zone needs no new machines.
nodes:
  lb: { k: lb, at: [2, 8], n: Load balancer }
  a: { k: server, at: [8, 2], n: Zone A, sub: 6 servers, s: down }
  b: { k: server, at: [8, 8], n: Zone B, sub: 6 servers, s: ok }
  c: { k: server, at: [8, 14], n: Zone C, sub: 6 servers, s: ok }
links: [[lb, a, cut], [lb, b], [lb, c]]
```

You can walk through it in [losing a zone](/stories/losing-a-zone).

## Constant work

A system with a calm mode and a busy mode has a mode you rarely run. Amazon's answer in places is to do the same work always: the system behind AWS Network Load Balancer re-reads its whole configuration file every few seconds, changed or not,, and health checkers push a full-size status table each time. A failure causes no surge, because there was never a quiet state to leave.

In your terms: refresh on a timer, keep the last good copy when the refresh fails, and alarm on its age.

```size
small: One server and a tested restore. Static stability here means the app still starts when your config service or registry is down.
medium: Capacity for one zone lost, running now. Images already on the machines, secrets cached, no call to the cloud API needed to keep serving.
large: Every recovery path reviewed for control plane calls, zonal capacity tested by draining a zone on purpose, and constant-work loops for configuration.
```

## Where it still bites

Spare capacity quietly becomes used capacity. Traffic grows, the two survivors could no longer carry it, and no graph complains. Alert on "peak load with one zone removed", not on current utilisation.

Autoscaling can undo you: scaled down overnight to what three zones need, you lose a zone at the morning ramp. Set the floor with the loss included. And caches, connection pools and database connection limits must survive two thirds of the servers taking all the traffic.

## When to skip it

If an outage of an hour or two is acceptable for a service, running 50% spare to avoid it is waste. Batch jobs can wait for replacements. Decide service by service.
