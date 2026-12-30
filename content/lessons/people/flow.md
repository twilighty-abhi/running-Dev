---
title: Speeding up anything but the constraint only makes a longer queue
summary: Map where a change waits, work out what limits the flow, and limit work in progress.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [value stream mapping, lead time, process time, work in progress, WIP, Little's law, theory of constraints]
models: [find-the-constraint, queues-explode, numbers-before-opinions]
check:
  - q: A team has 30 changes in progress and finishes 5 a week. They agree to hold 10 in progress and finish at the same rate. What happens to the average time a change takes?
    options: ["It stays at six weeks", "It falls from six weeks to two", "It falls from six weeks to four", "It cannot be estimated"]
    answer: 1
    why: Little's law says average time equals work in progress divided by throughput. 30 / 5 is 6 weeks and 10 / 5 is 2 weeks.
  - q: Changes wait two days for review and the build takes nine minutes. A proposal cuts the build to three minutes. What should you expect?
    options: ["Lead time falls by about two thirds", "Lead time barely moves", "Review gets faster too", "Deployment frequency triples"]
    answer: 1
    why: Six minutes out of more than two days is noise. The wait for review is where the time is.
  - q: Five steps each hand over work that is usable without rework 90% of the time. Roughly what share gets through all five cleanly, if the steps are independent?
    options: ["90%", "75%", "59%", "50%"]
    answer: 2
    why: 0.9 multiplied by itself five times is 0.59. Small defect rates at each handover add up.
sources:
  - title: "DORA: How to use value stream mapping to improve software delivery"
    url: https://dora.dev/guides/value-stream-management/
    note: The method, rough numbers being enough, and the recovery value stream
  - title: "DORA: Working in small batches"
    url: https://dora.dev/capabilities/working-in-small-batches/
    note: Why batch size affects feedback and flow
  - title: "Gene Kim: The Three Ways"
    url: https://itrevolution.com/articles/the-three-ways-principles-underpinning-devops/
    note: Optimising the whole path and not one silo
---
Every delivery path has one narrowest step. Work done faster before it piles up in front of it. Work done faster after it sits idle. The first question is always where the pile is, and the answer is often somewhere nobody is improving.

```predict
q: A change takes 6 hours of hands-on work and reaches users 9 working days later, at 8 hours a day. What share of that time was anyone working on it?
options: ["About half", "About a quarter", "Under 10%"]
answer: 2
why: 9 days is 72 working hours. 6 / 72 is about 8%. The other 92% is waiting.
```

## Draw the path once

A value stream map is a list of steps with two numbers each. **Process time** is hands-on work. **Lead time** is the clock time from the step being ready to it being done, waiting included. Take one recent change and follow it.

| Step | Process time | Lead time |
|---|---|---|
| Write and test | 4 h | 1 day |
| Wait for review, review | 30 min | 2 days |
| Manual test on staging | 1 h | 3 days |
| Change approval | 15 min | 2 days |
| Deploy window | 15 min | 1 day |

That is 6 hours of work in 9 days. Halving the coding time saves 2 hours out of 72. Removing the fixed deploy window saves 8.

Add a third number where rework happens: the share of work a step hands on that is **complete and accurate**, so the next step can use it without sending it back. Five steps at 90% each let only 59% through cleanly (0.9^5).

Rough numbers are enough, which is DORA's advice too. When steps take days, arguing over minutes is wasted time. Do it with the people who do each step, because each of them sees a queue the others do not.

## Work in progress is lead time

Little's law holds for any stable system: average items in progress equals throughput multiplied by average time in the system. Turned around:

`lead time = work in progress / throughput`

A team finishing 5 changes a week with 30 open takes 6 weeks on average. With 10 open, at the same rate, it takes 2. Nobody worked harder.

Busy people make this worse. In the simplest queueing model (random arrivals, one server), waiting grows with `u / (1 - u)`, where `u` is how busy the server is. At 50% the factor is 1, at 80% it is 4, at 90% it is 9. Real teams do not match the model exactly, but the shape holds: a reviewer or platform team with no slack is a slow one. See [queues and busy servers](/learn/judgement/queues-and-busy-servers).

## Work the constraint

The theory of constraints, from Eliyahu Goldratt, gives an order:

1. Find the step that limits the whole.
2. Stop wasting its time. If review is the constraint, send it small, tested, described changes.
3. Make the other steps serve it. Do not start new work faster than it can absorb.
4. Only then add capacity to it.
5. Look again, because it has moved.

Monday's version is a limit. Say each person has at most two changes open, and reviewing comes before starting something new. [Smaller changes](/learn/safe-delivery/small-changes) make both easier.

Follow the second path too: how an urgent fix gets from a page to production. DORA calls this the recovery value stream, and a slow one shows up in the middle of an incident.

Walk one change through it in [a change waits nine days](/stories/a-change-waits-nine-days).

```size
small: No map. Notice what you have half finished, and finish it before you start more.
medium: Map one typical change on a whiteboard in an hour, pick the longest wait, and try one change for two weeks.
large: Map per service, with every team on the path present. Expect the longest waits at the handovers between teams, which no single team can fix.
```

## Where it still bites

Knowledge work is not a factory line. Items differ in size, priorities change, and a design question can be the constraint without forming a visible queue. Treat the map as a way to have the argument with numbers on the table, not as a model of the truth.

A WIP limit that nobody is allowed to break becomes theatre. Production fixes jump the queue. Say so in the rule.

## When to ignore this lesson

If you work alone and ship the day you write, there is nothing to map. And when the work is exploratory, such as a spike to learn whether something is possible, the goal is learning, and lead time tells you little.
