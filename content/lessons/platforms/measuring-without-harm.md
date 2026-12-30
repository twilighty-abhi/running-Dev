---
title: Measure systems and journeys, never individuals
summary: Pick a few measures that answer a decision you must take, mix survey and system data, and keep them away from appraisals.
level: design
minutes: 10
verified: 2026-12-31
terms: [SPACE, DevEx, DX Core 4, Goodhart's law, developer survey, GSM]
models: [numbers-before-opinions, make-it-visible]
check:
  - q: A director wants pull requests merged per developer in performance reviews. What is the likely result?
    options: ["Much more value reaches the customers", "More, smaller pull requests and less trust", "Nobody changes how they work at all", "Reviews become noticeably more careful"]
    answer: 1
    why: A count tied to a person's rating is easy to raise without doing more.
  - q: Before building a dashboard, what should you be able to say?
    options: ["Which tool will draw it", "What you will do if the number turns out one way or the other", "How it compares with other companies", "That every metric is automated"]
    answer: 1
    why: If no result would change a decision, the measurement is a cost with no use.
  - q: Surveys say builds are painful. Build time data says the median is 4 minutes. What now?
    options: ["Trust the build data and close the matter", "Trust the survey and buy faster runners", "Ask, and slice the data to see what hides", "Run the same survey again next quarter"]
    answer: 2
    why: A disagreement is a finding. The pain may be in the slowest builds, the queue or one repository.
sources:
  - title: "DORA: Measurement frameworks"
    url: https://dora.dev/research/2025/measurement-frameworks/
    note: Decide why first, and combine self-reported and log data
  - title: "The Pragmatic Engineer: A new way to measure developer productivity"
    url: https://newsletter.pragmaticengineer.com/p/developer-productivity-a-new-framework
    note: The five SPACE dimensions and the DevEx authors' reasoning
  - title: "DX: Guide to the DX Core 4"
    url: https://docs.getdx.com/dx-core-4/
    note: A vendor framework of speed, effectiveness, quality and impact
  - title: "Software Engineering at Google, chapter 7: Measuring engineering productivity"
    url: https://abseil.io/resources/swe-book/html/ch07.html
    note: Decide the action before measuring, then goals, signals and metrics
  - title: "Spotify: How Spotify measures the value of Backstage"
    url: https://backstage.spotify.com/blog/how-spotify-measures-backstage-roi
    note: An observational comparison with no control group
---
The moment a number affects someone's rating, it stops describing the work and starts describing how they respond to the number. That is Goodhart's law in practice: a measure that becomes a target stops being a good measure.

So point measurement at the system. How long does provisioning take? Where do changes wait? Can a team do the task without help?

```predict
q: A study finds that developers who use your portal most also merge twice as many pull requests. What does it show?
options: ["The portal doubles output", "That the two go together, and not which causes which", "That the rest should be trained"]
answer: 1
why: Busy developers may simply visit the portal more.
```

This has a real example. Spotify found frequent Backstage users had 2.3 times the GitHub activity of the least frequent, and states that it had no control group and did not account for seasonality. Publishing the limits is the part to copy.

## Start from the decision

*Software Engineering at Google* describes asking, before any measuring: what result do you expect, what will you do if it holds, and what if it does not? Then work from **goals** to **signals** to **metrics**, so that the easy number does not choose the question. Their example studied whether a costly review process was worth keeping, with an agreement to end it if not.

## The frameworks

| Name | What it measures | Use it to |
| --- | --- | --- |
| [DORA's five](/learn/safe-delivery/pipeline-metrics) | Delivery throughput and instability of a service | Check delivery |
| SPACE | Satisfaction, performance, activity, communication, efficiency | Stop yourself using one dimension |
| DevEx | Feedback loops, cognitive load, flow state | Find friction |
| DX Core 4 | Speed, effectiveness, quality, impact | A vendor's ready-made set |

SPACE's point is that activity alone misleads. Core 4's speed measure counts pull requests per engineer, so keep it at group level.

## Two kinds of data

System data says how much. Surveys say where it hurts. Conversations say why. DORA notes that logs are not automatically objective either, since instrumentation varies.

For surveys: ask about a period and a behaviour ("last week, how long did you wait for CI?"), one idea per question, a stable core, and publish what you will do within weeks. People stop answering when nothing happens.

Small groups cannot give precise percentages. For a margin of 5 points at 95 percent confidence, a team of 50 needs 45 answers and a company of 200 needs 132. Below that size, talk to people instead.

## For a platform

Keep five: share of services on the path, time from nothing to first production deploy, share of requests completed with no human, one satisfaction question with comments, and cost per developer. Record them before you change anything.

## Lines to hold

| Level | Acceptable | Refuse |
| --- | --- | --- |
| Tools | Build time, queue time, flake rate | Nothing, measure freely |
| Team, seen by the team | Delivery measures, review wait | League tables |
| Individual | Private self-view | Commits, lines, pull requests or tokens in appraisals |

```size
small: No framework. Ask what was slowest this month and time it once.
medium: Two or three system numbers and a short survey twice a year, with a follow-up you announce.
large: A small research function, sampled surveys, percentiles from tooling, and a written rule on what data is never used for.
```

## Where it still bites

Good measures decay when teams learn what is watched. Review them yearly and retire the ones that have stopped telling you anything.

Small groups identify people. Do not report slices of fewer than about five.

## When to ignore this lesson

If everyone agrees the deploy takes all afternoon, fix the deploy. A baseline is for disagreements and for checking that the fix worked, not a permit to start.
