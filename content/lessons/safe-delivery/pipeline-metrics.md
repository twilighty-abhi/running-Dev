---
title: Measure the pipeline to find the wait, not to rank people
summary: Collect the five DORA measures from data you already have, and keep them from becoming targets.
level: operate
minutes: 8
verified: 2026-12-31
terms: [DORA metrics, change lead time, deployment frequency, change fail rate, deployment rework rate, recovery time]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: A team deployed 40 times last month. Three of those needed a rollback or an urgent fix. What is the change fail rate?
    options: ["3%", "7.5%", "13%", "40%"]
    answer: 1
    why: 3 divided by 40 is 7.5%. It counts deployments that needed immediate intervention, not bugs found later.
  - q: A manager sets a target of ten deploys a day for every team. What is the likely result?
    options: ["Delivery improves at the same rate", "Teams split or repeat deploys to hit the number", "Failure rate falls to zero", "Lead time is unaffected"]
    answer: 1
    why: The count is easy to raise without improving anything. DORA warns against exactly this.
  - q: Median time from commit to production is 3 days. CI takes 12 minutes. Where do you look first?
    options: ["Faster runners", "The waiting between the steps", "Test sharding", "A better build cache"]
    answer: 1
    why: 12 minutes is under 1% of 3 days. Nearly all the time is something waiting in a queue.
sources:
  - title: "DORA: software delivery performance metrics"
    url: https://dora.dev/guides/dora-metrics/
    note: The five metrics, their definitions and the common pitfalls
  - title: "DORA: Working in small batches"
    url: https://dora.dev/capabilities/working-in-small-batches/
    note: Batch size as a lever on the measures
---
The pipeline already records when each change was committed and when it reached production. That is enough to learn where delivery is slow and where it is fragile.

It is also enough to build a leaderboard, which will teach everyone to make the numbers look good.

```predict
q: Commit to production takes 3 days at the median. The pipeline itself runs for 25 minutes. You halve the pipeline time. How much does lead time improve?
options: ["By about half", "By about a quarter", "By less than 1%", "Not measurable at all"]
answer: 2
why: You saved about 12 minutes out of 4,320. The other three days are waiting, and no runner makes waiting faster.
```

## Five measures

DORA groups them in two. Measure one application or service at a time.

| Measure | Question it answers |
| --- | --- |
| Change lead time | From commit to running in production, how long? |
| Deployment frequency | How often do we deploy? |
| Failed deployment recovery time | When a deploy needs rescue, how long until it is rescued? |
| Change fail rate | What share of deploys need immediate intervention? |
| Deployment rework rate | What share of deploys are unplanned, forced by a production incident? |

The first three describe throughput, the last two instability. Read them together: speed alone rewards breaking things, stability alone rewards never shipping. DORA reports that for most teams the two go together.

## Collect them cheaply

Record one line for every production deploy: time, commit range, and later whether it needed rescue and whether it was itself a rescue.

```bash
echo "$(date -u +%FT%TZ),$GIT_SHA,$PREVIOUS_SHA,planned,ok" >> deploys.csv
git log --format=%ct "$PREVIOUS_SHA..$GIT_SHA"
```

The second command prints the commit time of every change that just shipped. Deploy time minus commit time is each one's lead time. Report the median and something like the 90th percentile, since an average hides the change that sat for a month.

Suppose a month has 40 deploys, 3 needing rollback or hotfix, and 4 that happened only to repair an incident. Change fail rate is 7.5%. Rework rate is 10%.

## Look for the wait

Split lead time into stages: waiting for review, review, CI, waiting to deploy, rollout. Take last month's changes and write the hours under each. The biggest number is your next project, and it is rarely CI. Then [shrink the batch](/learn/safe-delivery/small-changes), which tends to move several measures at once.

Add a few pipeline numbers that explain the five: CI duration, queue time, how often main is red, and flake rate.

```size
small: Do not build a dashboard. Once a quarter, ask how long the last change took to ship and why.
medium: Log deploys as above and look at the trend monthly in a short meeting that ends with one thing to change.
large: Collect automatically per service, show teams their own trend, and do not roll the numbers up into a company score.
```

## Where it still bites

Every definition leaks. What counts as a deploy, or as needing intervention? Write your answers down and keep them stable, or the trend measures the definitions.

Once a measure is a target, it gets gamed: tiny empty deploys, incidents relabelled as tasks. DORA names goal-setting, a single metric and cross-team comparison among the pitfalls.

The five say nothing about whether you shipped the right thing, or whether people are exhausted by shipping it.

With four deploys a month, a change fail rate jumps from 0% to 25% on one bad afternoon. At that volume, read the individual failures instead.

## When to ignore this lesson

If you know where the pain is, fix it. You do not need a baseline to notice that releases take a weekend. Measure when the team disagrees about the problem, or when you want to check that a change helped.
