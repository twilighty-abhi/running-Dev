---
title: A rota of three people is not a rota, it is a countdown
summary: Size a rota, set a limit on pages, and hand over so that being on call can be sustained.
level: operate
minutes: 8
verified: 2026-12-31
terms: [on-call, rota, pager load, handover, escalation, burnout]
models: [count-the-pagers]
check:
  - q: A single team runs weekly primary and secondary on call. Following Google's figure that on-call should take at most a quarter of an engineer's time, how many people does it need?
    options: ["3", "4", "8", "16"]
    answer: 2
    why: Two people are on duty at once and each may spend one week in four on duty, so 2 x 4 = 8.
  - q: A shift brings five incidents a night for months. What is the best response?
    options: ["Pay a larger on-call allowance and carry on as before", "Treat it as overload and give the team time to remove the causes", "Ask people to acknowledge faster", "Add a sixth alert to warn of the other five"]
    answer: 1
    why: Google targets at most two incidents a shift, to leave time to follow up. Money does not restore sleep or create the time to fix causes.
  - q: What must a shift handover always carry?
    options: ["Every log line and graph from the week, attached in full", "Open problems, recent risky changes, silenced alerts and what to watch", "Only the number of pages", "The next holiday dates"]
    answer: 1
    why: The next person needs what could page them and what has been switched off. A silence nobody knows about is how a real failure goes unseen.
sources:
  - title: "Google SRE Book: Being On-Call"
    url: https://sre.google/sre-book/being-on-call/
    note: The 25% rule, rota minimums, response times, six hours per incident, compensation
  - title: "Google SRE Workbook: On-Call"
    url: https://sre.google/workbook/on-call/
    note: Two incidents per shift, handover notes, shadowing, three to nine months to readiness
---
On call is the one part of the job that follows people home. Get it wrong and your most experienced engineers leave, taking the knowledge that made the pages bearable.

Three numbers decide whether a rota works: how many people share it, how often it pages, and how many of those pages are worth waking for.

```predict
q: Google's figures put the time to handle one incident properly (cause, fix, follow-up) at about...
options: ["30 minutes", "6 hours", "2 days"]
answer: 1
why: The page takes minutes. The work after it takes most of a shift, which is why the limit is two incidents per 12 hour shift.
```

## The size

Google's SRE book allows at most 25% of an engineer's time on call. With week-long shifts and a primary plus a secondary, one team in one place needs at least 8 people, or 6 per site with two sites.

You may not have 8. Then be honest about what you can promise:

| People | What works |
|---|---|
| 1 | No night cover. Say so. Make the system restart and fail safely by itself. |
| 2 to 3 | Cover what earns money, business hours plus a single loud alert at night. |
| 4 to 5 | A weekly primary with a named backup. Tight paging rules. |
| 8 or more | Primary and secondary, or follow the sun across two sites. |

Count holidays and sickness. A rota of four becomes a rota of three every summer.

## The load

The target Google publishes is no more than two incidents per shift. Count pages per shift and night pages separately, and review every one each week: did it need a person, then and there? See the decision [the pager that cried wolf](/incidents/the-pager-that-cried-wolf).

Give the on-call week permission to fix things. If they also carry a full load of feature work, the noisy alert survives for ever.

## The handover

A short written note, every time:

- what is broken or fragile now
- changes going out this week that could page
- alerts silenced, with the expiry
- anything a customer was promised

## Looking after people

Pay or give time back for out-of-hours work. Google offers time off or cash, with a cap. Let people swap shifts without a manager. New people shadow first, then take primary with an experienced backup. Google's teams did not expect new hires to be ready before three to nine months, so plan for that.

The on-call engineer is never alone. Publish who to escalate to, and make calling them normal. An engineer who is afraid to wake a colleague will struggle for an hour in silence.

```size
small: A phone alert for total outage only. A runbook of three steps. No promise you cannot keep.
medium: One rota of at least four, a weekly page review, written handovers, time off after bad nights.
large: Rota per service area with secondaries, follow-the-sun where teams exist, pager load as a reported health measure with a limit that pauses feature work.
```

## Where it still bites

Averages hide the unlucky. Three quiet shifts and one with nine pages average out nicely and still break a person. Look at the worst shift.

Follow-the-sun removes night pages and adds handovers, where context gets lost.

## When to ignore this lesson

If the business does not need night cover, do not run night cover. An internal reporting tool that fails at midnight can wait for breakfast, and saying so costs nothing.
