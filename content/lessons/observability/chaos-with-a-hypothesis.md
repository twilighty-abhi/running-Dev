---
title: Breaking things is only an experiment if you said what should happen
summary: Run fault injection with a hypothesis, a limit on harm and a way to stop, at the size you are.
level: design
minutes: 8
verified: 2026-12-31
terms: [chaos engineering, game day, fault injection, steady state, blast radius, abort condition]
models: [blast-radius, static-stability]
check:
  - q: Which is a chaos experiment?
    options: ["Deleting a random pod in production and watching the channel to see what happens", "Adding 500 ms to calls to the payment service for 5% of users, expecting checkout success to stay above 99%, and stopping if it does not", "Restarting everything on a Friday", "Running a load test with no targets"]
    answer: 1
    why: It names the fault, the expected steady state, who is exposed and when to stop. Without those you only know that something happened.
  - q: You already know that the service fails if the cache is unreachable. Should you run an experiment to show it?
    options: ["Yes, because a demonstration is the only evidence people accept", "No, fix it first and then experiment to check the fix", "Yes, but only in production", "No, and never test the cache"]
    answer: 1
    why: An experiment is for finding what you do not know. Causing a failure you can already predict only hurts users.
  - q: Why add latency to a dependency as well as killing instances?
    options: ["It is cheaper than terminating instances in the cloud", "A slow dependency often hurts more than a dead one, because callers wait and pile up", "Killing instances is not allowed", "Latency cannot cause failure"]
    answer: 1
    why: A dead peer fails fast. A slow one holds connections and threads, which is how one service drags down its callers.
sources:
  - title: "Principles of Chaos Engineering"
    url: https://principlesofchaos.org/
    note: Steady state, hypothesis, real-world events, minimising blast radius
  - title: "Basiri and others: Automating chaos experiments in production (Netflix)"
    url: https://arxiv.org/abs/1905.04648
    note: Control and experiment groups at 1% each, automatic stop, business hours, traffic cap
  - title: "AWS Fault Injection Service: Stop conditions"
    url: https://docs.aws.amazon.com/fis/latest/userguide/stop-conditions.html
    note: Stopping an experiment from a CloudWatch alarm
---
Recovery paths rot. The failover that worked a year ago has since met new config, new dependencies and new people. The only way to know is to use it, on a day you chose.

```predict
q: A team wants to start chaos engineering by terminating random production instances. They have no dashboard showing checkout success. What do they learn when they do it?
options: ["Which services are fragile", "Very little, until a customer complains", "That the platform is resilient"]
answer: 1
why: Without a measured normal you cannot tell whether the experiment changed anything. Observability comes first.
```

## The method

From the Principles of Chaos:

1. Define **steady state** as something measurable that users care about, such as orders per minute.
2. State the hypothesis: it will stay steady while this fault happens.
3. Inject a realistic event: an instance lost, a slow dependency, a zone gone, a full disk.
4. Compare with a control group and try to disprove the hypothesis.

Netflix automated this. In the example in its paper, the experiment and the control group each get 1% of users. Experiments run in weekday office hours, stop automatically on too much customer harm, are capped in total traffic, and do not run during a regional failover.

## A game day on one page

Before: hypothesis, fault, scope, who can stop it, the signal that stops it, how to undo, who has been told. During: one person injects, one watches, one records. After: what surprised you, and two actions.

A game day also tests people. Did the alert fire? Did the runbook match reality? Could the on-call person find it and use it?

Cloud tools can stop on their own. In AWS Fault Injection Service, a CloudWatch alarm you define as a stop condition ends the experiment.

## The ladder

1. On paper: "what happens if the database primary dies?"
2. In staging, with the whole team watching.
3. One instance in production, in office hours.
4. Latency and errors on one dependency, for a small share of traffic.
5. A zone. Then, if you must, a region.

Climb one rung at a time.

```size
small: Once a quarter, restart the server and restore a backup somewhere else. That is the experiment that matters at your size.
medium: A game day each quarter in staging, then single instance and dependency faults in production.
large: Scheduled and automated experiments with control groups and automatic stops, plus zone exercises that include the people.
```

## Where it still bites

Staging lies about scale, traffic mix and real dependencies, so a pass there is weak evidence. Production is strong evidence and can hurt. That tension does not go away.

A test that passes once ages like any other. Repeat the ones that protect something important.

## When to ignore this lesson

While you still have known single points of failure and no restore test, fix those. Injecting faults into a system you already know to be fragile is theatre. So is experimenting in a regulated or safety setting without the approvals it needs.
