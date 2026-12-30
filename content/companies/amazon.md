---
title: "Amazon: small teams, slow waves, automatic rollback"
summary: How Amazon has described getting a change to every region, what the October 2025 outage showed it did not cover, and what to take at your size.
order: 2
verified: 2026-12-31
sources:
  - title: "Amazon Builders' Library: Automating safe, hands-off deployments (Clare Liguori, 2020)"
    url: https://builder.aws.com/content/3ErTKQOTKc5NIw031UePBPxTQ6I/automating-safe-hands-off-deployments
    note: Pipelines, one-box, waves, bake times, automatic rollback
  - title: "Werner Vogels: The story of Apollo (2014)"
    url: https://www.allthingsdistributed.com/2014/11/apollo-amazon-deployment-engine.html
    note: The deployment engine and the 50 million deployments figure
  - title: "AWS: Two-pizza teams"
    url: https://aws.amazon.com/executive-insights/content/amazon-two-pizza-team/
    note: Team size and single-threaded ownership
  - title: "AWS Well-Architected: Operational Readiness Reviews (2022)"
    url: https://docs.aws.amazon.com/wellarchitected/latest/operational-readiness-reviews/wa-operational-readiness-reviews.html
    note: Correction of Error reviews and how they feed the readiness checklist
  - title: "Amazon Builders' Library: Static stability using Availability Zones"
    url: https://builder.aws.com/content/3K9SiqiJ369TGkkGzqPM95BuYWI/static-stability-using-availability-zones
    note: Capacity headroom across zones and staggered zonal deployment
  - title: "AWS: Summary of the DynamoDB disruption in us-east-1, October 2025"
    url: https://aws.amazon.com/message/101925/
    note: The outage and the promised changes
---

The line everyone repeats is that Amazon deploys every 11.7 seconds. We found no source from Amazon for it. What Amazon has published is more useful: a deployment that takes days on purpose.

## What they built

Teams small enough to be fed by two pizzas, under ten people, each owning a service for its whole life with nobody to hand it to afterwards. Under them, shared deployment tooling.

The older tool was called Apollo. In 2014 Werner Vogels wrote that it had done 50 million deployments in the previous 12 months, to development, test and production hosts. That is more than one a second, and it counts hosts, not releases. It updated a fraction of a fleet at a time, evenly across data centres, so the service stayed up.

## From commit to production

This is the process as a 2020 article by a senior principal engineer describes it.

A typical service has several pipelines, not one: application code, infrastructure, operating system patching, configuration and feature flags, and operator tools. A change passes through pre-production stages and then production in waves.

| Step | What happens |
|---|---|
| One-box | The new version takes at most 10% of a region's or zone's requests |
| Wave 1 | A low-traffic region, one zone or cell at a time |
| Wave 2 | A high-traffic region, one zone or cell at a time |
| Wave 3 | Three regions in parallel |
| Waves 4 and 5 | Up to 12 regions, then the rest |

Inside a stage, at most 33% of hosts are replaced at once. The pipeline waits at least an hour after one-box, at least 12 hours after the first regional wave, and two to four hours or more after each later one. By default the whole trip takes about four or five business days.

No one watches a graph to approve each step. A high-severity alarm across the team's services rolls the deployment back by itself, during the rollout or the wait after it, and blocks new ones while it is active. Deployments also avoid nights, weekends and holidays, and many teams skip Fridays.

## Who runs it

The team that built it. Two habits carry knowledge between teams. After a significant event, the team writes a Correction of Error, or COE, a review aimed at actions. Lessons that apply more widely become questions in the Operational Readiness Review, a checklist teams go through from design onwards. An outage in one team becomes a question the next team has to answer.

The capacity rule is just as concrete. With three zones, Amazon describes running 50% more than needed, so each zone sits at about two thirds of its tested load and losing one needs no emergency scaling. See [static stability](/learn/designing-for-failure/static-stability).

## When it breaks

On 19 and 20 October 2025, DynamoDB's DNS automation in us-east-1 raced with itself. A delayed worker applied an old plan over a newer one, clean-up then deleted it, and the regional endpoint was left with no addresses. DNS was back by 2:25 AM Pacific. EC2 launches did not fully recover until 1:50 PM, because the system that manages the hosts had lost its leases and collapsed under the work of getting them all back.

Careful wave deployment does not help with a latent race in software that was already everywhere, or with a recovery path nobody had run at that size. AWS disabled the DNS automation worldwide and promised tests for the recovery workflow. Play it in the [AWS replay](/replays/aws-october-2025).

## What you can copy

- **One-box first.** One server or pod takes the new version, with its own alarms and automatic rollback. See [canary size](/learn/safe-delivery/canary-size) for how long to wait.
- **Alarms as the gate.** If an alarm would page someone, it should also stop the rollout.
- **A separate path for configuration and flags**, with the same checks. See [config is a deploy](/learn/safe-delivery/config-is-a-deploy).
- **Review incidents in writing, then add one line to a checklist.** Ten lines from your own failures beat a hundred from the internet.
- **One owner per service.** A shared service with three owners has none.

## What you should not

Do not copy five days of waves with one region. The schedule exists because there are many regions and a bad change in all of them is catastrophic. With one region, do one-box, wait long enough to see real traffic, then roll the rest. See [waves and bake time](/learn/safe-delivery/waves-and-bake-time).

Do not split five engineers into three two-pizza teams. The point is that a team can own its service end to end, which is already true of your one team.
