---
title: "Honeycomb: ship each merge on its own, watch it in an earlier copy, and expect to be surprised anyway"
summary: Honeycomb's automatic deploys, its environments that observe each other, and what a November 2026 outage showed about well tested changes.
order: 15
verified: 2026-12-31
sources:
  - title: "Charity Majors: Deploys, it's not actually about Fridays (2019)"
    url: https://charity.wtf/2019/10/28/deploys-its-not-actually-about-fridays
    note: Automatic deploy after merge and the case against Friday freezes
  - title: "Honeycomb: Incident review meta-review (August 2020)"
    url: https://www.honeycomb.io/blog/incident-review-meta-review-august-2020
    note: The hourly cron deploy, dogfood first, five incidents and their lessons
  - title: "Honeycomb: A full Kubernetes migration (2023)"
    url: https://www.honeycomb.io/blog/kubernetes-migration
    note: Prod, dogfood and kibble, and the move to EKS
  - title: "Honeycomb: Incident report, ingestion outage (December 2026)"
    url: https://www.honeycomb.io/blog/incident-report-ingestion-outage
    note: The staged rollout of the Kafka client change and why it did not catch the fault
---

"Never deploy on Friday" sounds careful. Charity Majors, a co-founder of Honeycomb, argued in 2019 that it is a sign of risky deploys, and that systems are more stable when changes keep flowing one at a time.

## What they built

An observability product, run by a team that uses the same product to watch itself. In 2023 they described three environments: production, a second copy called dogfood that receives production's telemetry, and a third, kibble, that watches dogfood. Each layer is operated with the one above it, so engineers meet their own product under real use.

## From commit to production

The 2020 account is pleasingly plain. A merge to main triggers CI. A green run stores a release archive in object storage. Once an hour, staggered a little between hosts, a cron job on each host fetched the newest one. Dogfood got it first, giving about half an hour to notice a bad release.

No controller, no service mesh. That served them from 2016, and the same 2020 review says it had outgrown its assumptions: checks did not simulate query load, and an hourly batch made the bad commit harder to find. By March 2023 they had moved to Kubernetes.

Risky changes also go behind feature flags and soak in the earlier environments before production.

## Who runs it

Engineers ship and watch their own changes. Alerts in 2020 were based on how fast the error budget was burning, which the review credits with catching small partial failures that plain thresholds could miss. See [burn rate alerts](/learn/observability/burn-rate-alerts).

## When it breaks

On 25 November 2026, US ingestion was badly degraded for 42 minutes and then fully unavailable for 10.

The change involved was careful. A new Kafka producer library went in behind a flag: one partition in kibble with a day's soak, then wider, including killing brokers. Then dogfood with harsher kills and more soaking, then the European production region, then the US with automated checks every 20 minutes. It still had a bug that appeared only under a rare race.

The report is clear that the library was a trigger, not the whole cause. Months of efficiency work had let each pod hold more requests while the autoscaling thresholds stayed put, so there was less room than anyone thought. When the flag was turned off, the system had already tipped into a state that kept itself broken. The report also notes that all that testing made people slower to revert. Among the fixes: decide the criteria for reversing certain rollouts before they start.

See [metastable failures](/learn/designing-for-failure/metastable-failures).

## What you can copy

- **Deploy every merge, one change at a time**, once rollback is a single command. A cron job that fetches the newest build is a legitimate pipeline.
- **Run the change somewhere real first**, ideally something your own team uses daily.
- **Write the revert rule before the rollout**: what you will see, and that seeing it means switch it off, no debate.
- **Re-check autoscaling after a performance win.** Less CPU per request can hide less headroom.
- **Review incidents in batches** as well as one by one. The 2020 review found faults clustering where configuration joins systems together.

## What you should not

Do not remove the Friday rule before you have fast rollback, alerts you trust and someone on call who can act. The rule is a symptom; fix what it covers for.

Do not copy three environments that observe each other unless your product is the tool that observes. One staging with real use beats three idle ones.

Do not read a passed soak test as proof. It shows the faults your test conditions could produce.
