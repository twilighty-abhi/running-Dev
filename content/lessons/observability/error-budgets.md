---
title: An SLO with no policy behind it is a graph
summary: Set a target you can afford, turn it into a budget of failures, and agree what happens when it is gone.
level: design
minutes: 9
verified: 2026-12-31
terms: [SLO, SLA, error budget, nines, budget policy]
models: [numbers-before-opinions]
check:
  - q: A service has a 99.9% success target and serves 3 million requests in four weeks. One incident fails 1,500 requests. How much of the budget did it spend?
    options: ["Half", "About 5%", "All of it", "A tenth"]
    answer: 0
    why: The budget is 0.1% of 3 million, which is 3,000 failed requests. 1,500 is half of that.
  - q: Your service has run at 99.99% for a year, with a target of 99.9%. A product manager suggests raising the target to 99.99% "because we already hit it". What is the best answer?
    options: ["Yes, a target should always match what the service really does", "No, choose the target from what users need, since a tighter one costs speed", "Yes, but only for the next quarter", "No, targets should always be 99.9%"]
    answer: 1
    why: Current performance is luck plus history. Committing to it forbids risk you could afford and may force heroic effort to keep.
  - q: The budget is spent because a shared network failed for the whole company. What does a sensible policy do?
    options: ["Freeze all releases anyway, since rules are rules", "Delete the SLO for that month", "Count it, but let feature work continue, as an exception written in advance", "Move the target down to fit"]
    answer: 2
    why: A freeze that cannot help anyone discredits the policy. The exception has to be agreed before the day, or it is just an argument won by whoever is loudest.
sources:
  - title: "Google SRE Workbook: Example Error Budget Policy"
    url: https://sre.google/workbook/error-budget-policy/
    note: The freeze rule, the exceptions, the 20% postmortem trigger and escalation
  - title: "Google SRE Book: Service Level Objectives"
    url: https://sre.google/sre-book/service-level-objectives/
    note: SLO against SLA, choosing targets, not overachieving, Chubby's planned outages
  - title: "Google SRE Workbook: Implementing SLOs"
    url: https://sre.google/workbook/implementing-slos/
    note: Budget arithmetic and rolling against calendar windows
---
A service level objective (SLO) is a target for an indicator over a window, such as 99.9% of requests succeeding over 28 days. What is left over, 0.1%, is the error budget: the failure you have decided you can live with.

That budget is something to spend, on risky releases, migrations and experiments. It only works if everyone agreed beforehand what happens when it runs out.

```predict
q: A 99.9% target over 30 days allows how much complete outage?
options: ["About 4 minutes", "About 43 minutes", "About 7 hours"]
answer: 1
why: 30 days is 43,200 minutes. 0.1% of that is 43.2 minutes.
```

## What each nine costs you

| Target | Full outage allowed per 30 days | Per 365 days |
|---|---|---|
| 99% | 7 h 12 min | 3.65 days |
| 99.5% | 3 h 36 min | 1.83 days |
| 99.9% | 43 min | 8 h 46 min |
| 99.95% | 22 min | 4 h 23 min |
| 99.99% | 4.3 min | 53 min |

Read the bottom row again. At 99.99% nobody can be woken, find the laptop and fix anything in time. You are paying for automatic failover, staged releases and redundant zones, or you are not getting that number. Try the sums yourself in the [error budget drill](/drills/error-budget).

## Choosing the target

Ask what a user would notice, and what the things you depend on can deliver. A target above your hosting provider's real record is a wish.

Do not copy your current performance. The SRE book's advice is to start loose and tighten, and not to overshoot by much either, because people build on what you do, not on what you promised. Google's Chubby lock service was so dependable that others stopped handling its failure, so its team caused planned outages in quarters that had been too good.

An SLA is different. It is a contract with a penalty. Keep the SLO stricter than the SLA so you hear about trouble before your lawyer does.

Prefer a rolling window of whole weeks. A calendar month resets on the first, which invites shipping the risky thing on the thirtieth.

## The policy

The SRE Workbook publishes an example policy. Its spine is short:

- Meeting the SLO: release as usual.
- Over budget for the last four weeks: stop changes other than the most urgent fixes and security, until back inside.
- One incident eats more than 20% of the budget: write a postmortem, with at least one top-priority action.
- Exceptions: a company-wide network failure, a fault in another team's service that they are already freezing for, traffic that was never covered such as load tests, and errors no user felt.
- Disagreements go to a named executive.

A hard freeze has a cost: changes queue, and the thaw ships them in one large, risky lump. Many teams use steps instead, such as slower rollouts and a second reviewer at 50% spent, and a freeze only at 100%. Good engineers disagree here. What nobody sensible does is decide on the day.

Get product, engineering and operations to sign the policy while the budget is full. That is the only day the conversation is easy.

```size
small: No formal SLO. Decide what outage length would make you stop features and fix things, and write that sentence down.
medium: One or two SLOs on the journeys that matter, a four-week rolling window, a half-page policy agreed with product. Review monthly.
large: SLOs per journey, burn-rate alerts, a signed policy with exceptions and an escalation path, and a quarterly review that is allowed to change targets.
```

## Where it still bites

SLO programmes usually fail quietly. The target is always red, so people stop looking. Or hundreds are generated automatically and none has an owner. Or the number is used to grade people, who then redefine "valid". Start with fewer than you think.

A budget also measures only what the indicator sees. Data quietly corrupted while every request returns 200 spends nothing.

## When to ignore this lesson

Some failures have no acceptable budget, such as leaking one customer's data to another. Those are bugs to prevent, not rates to manage. And before product-market fit, a promise about reliability may be worth less than the next feature. Say so openly rather than publishing a target you will not defend.

Next, alert on the speed of spending, in [burn-rate alerts](/learn/observability/burn-rate-alerts).
