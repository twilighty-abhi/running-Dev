---
title: A 1% canary tells a small app nothing
summary: How much traffic and time a canary needs before a green dashboard means anything.
level: design
minutes: 9
verified: 2026-12-31
terms: [canary, control, baseline, bake time]
models: [numbers-before-opinions]
check:
  - q: You serve 40 requests a second. The canary gets 1% for ten minutes and shows no errors. What do you know?
    options: ["The release is safe", "Almost nothing, because it saw about 240 requests", "The release is safe for reads", "The canary is broken"]
    answer: 1
    why: 40 x 1% x 600 seconds is 240 requests. A bug that fails 1 request in 200 would show about once, which is easy to miss.
  - q: Why compare the canary with a fresh copy of the old version, and not with the whole fleet?
    options: ["It costs less", "The rest of the fleet serves different users", "A process that just started is slower anyway", "Alerts only work on groups of equal size"]
    answer: 2
    why: A process that just started is slower for reasons that have nothing to do with your change. Starting both at the same moment removes that difference.
sources:
  - title: "Google SRE Workbook: Canarying Releases"
    url: https://sre.google/workbook/canarying-releases/
    note: The canary and control method, and choosing size and duration
  - title: "Amazon Builders' Library: Automating safe, hands-off deployments"
    url: https://builder.aws.com/content/3ErTKQOTKc5NIw031UePBPxTQ6I/automating-safe-hands-off-deployments
    note: One-box stages and bake times at very large scale
---
The advice to send 1% of traffic to a new version comes from companies where 1% is thousands of requests a second. Copy it at your size and you get a green dashboard that has not seen enough traffic to be anything else.

A canary is an experiment. Before you trust the result, ask how long it needs to run.

```predict
q: Your app has 10,000 daily users. A new release fails 1 request in 200. You give the canary 1% of peak traffic. How long until it has produced ten failures?
options: ["About a minute", "About ten minutes", "About an hour", "About a day"]
answer: 2
why: Peak is about 58 requests a second. 1% of that is 35 requests a minute, and 1 in 200 of those is one failure every six minutes. Ten failures take close to an hour.
```

```widget
canary-time
```

## The arithmetic

Failures seen = traffic x canary share x failure rate x time. Turn it around and you get the time you need:

`time = failures you want to see / (traffic x share x failure rate)`

Ten failures is a working number, not a law. One or two errors happen on a normal day. Ten in a group that usually has none is hard to explain away. If your normal error rate is already high, you need more, because you are looking for a difference and not for a first sign.

Two levers are yours. You can send more traffic, which exposes more people. Or you can wait longer, which delays every release. Small apps should nearly always send more traffic.

```size
small: Skip the canary. Deploy, run one real order through, and keep the rollback one command away.
medium: Two servers, so send half the traffic to the new one and watch for five minutes. Crude, and it works.
large: Now 1% means something. Compare it with a fresh copy of the old version, not with the whole fleet, or you will mistake a cold cache for a bug.
```

## Where it still bites

Errors are the easy case. A memory leak needs hours. A bug in the monthly invoice needs the end of the month. A crash that only happens on ARM needs an ARM machine in the first group.

No traffic percentage fixes those. Write down which failures your canary cannot see, and cover them some other way: a longer wait after the first wave, a test that runs the month-end job, a first group that contains one of each kind of machine.

Watch out for the shared database as well. A canary that writes bad rows has already reached every customer, whatever its share of the traffic.

## When to ignore this lesson

If the change cannot be undone, such as dropping a column, a canary is the wrong tool. Make the change reversible first. And if you deploy to people who chose to go first, such as your own staff, you can start with a tiny group, because they will tell you what the graphs do not.
