---
title: Widen in waves, and wait long enough for the slow bug
summary: Choose wave sizes and waiting times from what can go wrong, not from habit.
level: design
minutes: 9
verified: 2026-12-31
terms: [wave, ring, one-box, bake time, rolling update, maxSurge, maxUnavailable]
models: [blast-radius, numbers-before-opinions]
check:
  - q: A leak takes 20 minutes to show. Your rollout waits 5 minutes between waves and takes 20 minutes in total. What does the wait protect?
    options: ["Everything after the first wave", "Nothing, all waves go out first", "Only the last wave", "Half of the fleet"]
    answer: 1
    why: A wave only protects the next one if the bug shows before the next one starts. Short waits catch fast bugs and let slow ones reach everyone.
  - q: A Kubernetes Deployment has 8 replicas and the default rolling update settings. What is the fewest available Pods during a rollout?
    options: ["4", "6", "7", "8"]
    answer: 1
    why: maxUnavailable defaults to 25%, and 25% of 8 is 2, so at least 6 stay available. maxSurge allows 2 extra while it works.
  - q: Why should the first wave after a one-server test go somewhere with low traffic, and a later one somewhere busy?
    options: ["Quiet limits harm, busy finds rare paths", "Busy places usually have better hardware", "It keeps the whole pipeline much shorter", "Quiet places never show any bugs at all"]
    answer: 0
    why: The first exposure should hurt few people. But a quiet place may never send the unusual request, so a busy one has to come before you go wide.
sources:
  - title: "Amazon Builders' Library: Automating safe, hands-off deployments"
    url: https://builder.aws.com/content/3ErTKQOTKc5NIw031UePBPxTQ6I/automating-safe-hands-off-deployments
    note: One-box stages, five waves, bake times, rollback alarms, blockers and time windows
  - title: "Microsoft Learn: Safe deployment practices"
    url: https://learn.microsoft.com/en-us/devops/operate/safe-deployment-practices
    note: Rings, a day of bake time that includes a peak, and hotfix rules by severity
  - title: "Kubernetes documentation: Deployments"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
    note: maxSurge, maxUnavailable, rounding and progressDeadlineSeconds
---
A rolling update replaces servers a few at a time. That keeps you up during the swap. It does not protect anyone from a bad release unless something stops it.

Staged rollout adds two things: a check between steps that can say no, and enough time for the check to have something to see.

```predict
q: Twenty locations, a release with a memory leak that needs 20 minutes to show. You go 1, then 3, then 6, then 10, waiting 5 minutes between waves. How many locations get the leak?
options: ["1", "4", "10", "All 20"]
answer: 3
why: The waves start at about 0, 5, 10 and 15 minutes. The first location shows the leak at minute 20, after the last wave has gone. Careful wave sizes did nothing without the wait.
```

## One box, then waves

Amazon's published recipe is a good shape to copy, and much of it shrinks well.

- Every production wave starts with **one box**: a single machine or container, usually serving at most 10% of requests there. It rolls back on its own metrics, because a small share of errors may not move the overall number.
- **Waves** grow: a quiet region first, then a busy one, then 3 regions at once, then up to 12, then the rest.
- **Bake time** is the watching period after a stage. A typical pipeline there waits at least 1 hour after each one-box, at least 12 hours after the first regional wave, and 2 to 4 hours after later ones. It also waits for enough requests.
- A whole rollout takes about four or five business days.

Microsoft calls the same idea **rings**, and suggests that a day of bake time which includes a peak exposes most latent bugs.

You are not Amazon. Keep the order, scale the numbers.

## Choosing the numbers

Ask what each wait is for. Errors on a main path show in minutes. Leaks and connection exhaustion take hours. A midnight job takes until midnight. Your longest wait should cover the slowest failure you care about and cannot test.

Then ask what the first wave must contain. If some machines differ, by processor, operating system version or the biggest customer, one of each belongs early, or the difference meets the change last.

Try it: the [rollout planner](/labs/rollout-planner) gives you 20 locations, some of them on ARM, and releases with fast, slow and hardware-only bugs.

## The same idea inside one cluster

A Deployment's defaults are `maxSurge: 25%` and `maxUnavailable: 25%`. `minReadySeconds` is 0, so a Pod counts as available as soon as it is ready.

```yaml
spec:
  replicas: 8
  minReadySeconds: 60
  progressDeadlineSeconds: 600
  strategy:
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
```

One new Pod at a time, none removed until it has been ready for a minute. Readiness still only asks "can you take traffic". A Pod that answers every order with an error can pass it. And when the deadline passes, Kubernetes marks the rollout as failed. It does not roll back. Something of yours has to.

## Gates that stop it

Roll back automatically on error rate, latency and saturation, plus a sharp drop in request count, which catches a release that stopped receiving work. Refuse to start a new rollout while an alarm is firing. Decide when deploys may start, so that someone is awake if it fails.

```size
small: One or two servers. Deploy one, run a real order through it, then the other. Waves are not your problem.
medium: One canary server, five to fifteen minutes, automatic rollback on errors, then the rest. Run the whole thing in working hours.
large: One-box per wave, waves by region or cell, bake times set from how long your past bugs took to show, and alarms that stop the pipeline without a person.
```

## Where it still bites

Waves protect against failures that show up where you deployed. A bad row in a shared database, or a flood of retries against a shared service, reaches everyone from wave one.

Long rollouts mean several versions live at once, sometimes for days. Every interface between them must work in both directions.

A pipeline that takes five days tempts people to skip it for urgent fixes. Amazon allows shorter bake times only with review by very senior engineers, keeps the same stages, and watches actively. Write your version of that rule before you need it.

## When to ignore this lesson

A change you cannot run side by side with the old one, such as some protocol or schema changes, needs to be [split into steps](/learn/safe-delivery/way-back) first. And for an internal tool used by ten colleagues, deploy to all of them and ask.
