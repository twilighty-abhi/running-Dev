---
title: Put the code on the servers long before anyone sees it
summary: Use flags to separate deploying from releasing, and stop them piling up into a second codebase.
level: design
minutes: 8
verified: 2026-12-31
terms: [feature flag, feature toggle, kill switch, dark launch, flag debt]
models: [one-way-door, blast-radius]
check:
  - q: A new checkout is behind a flag. It breaks at 1 p.m. What is the fastest safe step?
    options: ["Redeploy the previous version", "Turn the flag off", "Write a fix and deploy it", "Restart the servers"]
    answer: 1
    why: The old checkout is already running in the same process. Turning the flag off takes seconds and moves no code.
  - q: A flag service is unreachable when a server starts. What should the server do?
    options: ["Refuse to start", "Turn every new feature on", "Use a safe default or the last known value", "Wait until the service answers"]
    answer: 2
    why: A flag service that can stop your app from starting is a new single point of failure. Decide the fallback for each flag when you create it.
  - q: A flag has been at 100% for four months. What is it now?
    options: ["A useful safety net for bad days", "An untested path someone can still switch on", "A permission setting for one group", "Harmless configuration, nothing more"]
    answer: 1
    why: The off branch has not run in months and nobody tests it. Flipping it is no longer a rollback, it is deploying unknown code.
sources:
  - title: "Martin Fowler (Pete Hodgson): Feature Toggles"
    url: https://martinfowler.com/articles/feature-toggles.html
    note: The four kinds of toggle, their lifetimes, testing and managing them as inventory
  - title: "Software Engineering at Google, chapter 24: Continuous Delivery"
    url: https://abseil.io/resources/swe-book/html/ch24.html
    note: Guarding changes with flags, and rolling flag changes out gradually
---
Deploying puts new code on servers. Releasing lets people use it. When those are one event, every launch is also an infrastructure change, and the only way back is to move code again.

Split them. Ship the code dark, turn it on later, and keep the switch.

```predict
q: Marketing wants a new offers page live at 9:00 sharp on Monday. What is the calmest way to do it?
options: ["Deploy at 8:55 on Monday", "Deploy last week behind a flag, switch it on at 9:00", "Keep a branch and merge at 9:00", "Freeze everything until Monday"]
answer: 1
why: The risky part, getting code onto machines, happens days earlier with time to spare. Monday is a configuration change you can reverse in seconds.
```

## The smallest flag

```typescript
const newCheckout = flags.isOn('new-checkout', { userId: user.id }, false)
return newCheckout ? checkoutV2(cart) : checkoutV1(cart)
```

The last argument is what happens when the flag system cannot answer. Choose it deliberately. For new behaviour it is almost always "off".

Ask the flag once per request, near the edge, and pass the answer down. A flag read in six places can give six answers while it is changing.

## Four kinds, with different lives

Pete Hodgson's article sorts flags by what they are for. It is worth knowing which you are creating.

| Kind | Purpose | Lives for |
| --- | --- | --- |
| Release | Merge unfinished work | A week or two |
| Experiment | Compare behaviours on real users | Until the result is clear |
| Ops | Switch off something costly or risky | Short, though a few stay as kill switches |
| Permission | Features for a plan or a group | Years |

Release flags are debt from the day you add them. Kill switches and permissions are product, and need tests for both sides for as long as they exist.

## A flag flip is a production change

It changes behaviour, so give it what a deploy gets: review, a record of who and when, and gradual exposure. Google's book on software engineering warns that turning a flag on for everyone at once is not a good idea. Go staff, then 1%, then 10%, watching the same graphs you would watch for a [canary](/learn/safe-delivery/canary-size).

Put the flag changes on the same timeline as your deploys. During an incident, ["what changed?"](/learn/safe-delivery/config-is-a-deploy) must include them.

## Keeping them few

Ten independent flags make 1,024 combinations. You will not test them. Test what is on in production now, what you are about to turn on, and everything new switched off.

Then manage flags as inventory. Each gets an owner and an expiry date when created. Add the removal task in the same hour. Some teams make a test fail once a flag is past its date, which is rude and works.

Never reuse a flag's name or bit for a new meaning. A machine still running old code will read the new setting and do the old thing. Knight Capital's 460 million dollar loss in 2012, which Hodgson's article points to, is [worth stepping through](/replays/knight-capital-2012).

```size
small: A few booleans in config or a database table. No vendor, no SDK, and delete them as soon as the feature settles.
medium: A flag tool or a small service with percentage rollout, an audit log and a last-known-value cache in the app.
large: Flag changes go through the same staged, health-checked rollout as code, with ownership, expiry reports and limits on how many are live.
```

## Where it still bites

A flag cannot undo data. If the new path writes records the old path cannot read, turning it off breaks those records. Make the format compatible [first](/learn/safe-delivery/way-back).

Flags hide code from users, not from anyone who downloads your app or reads your JavaScript. Secret launches need more than a boolean.

Long-lived flags multiply test paths and confuse newcomers. A codebase with 300 of them has 300 questions nobody can answer quickly.

## When to ignore this lesson

A bug fix needs no flag. Neither does a change you can roll back in a minute with a small audience. Flags are for work that is large, risky or timed to a date, and every one you skip is one you never have to remove.
