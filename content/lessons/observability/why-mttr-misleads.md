---
title: Your MTTR chart can improve while nothing got better
summary: Stop judging progress by average recovery time, and measure the steps you actually changed.
level: expert
minutes: 8
verified: 2026-12-31
terms: [MTTR, MTTM, mean time to recovery, incident metrics, MTBF]
models: [numbers-before-opinions]
check:
  - q: MTTR fell from 3 hours to 2 hours this quarter, over eight incidents. What can you conclude?
    options: ["The new tool works and should be rolled out to other teams", "Very little, because a few long incidents can move an average this much by chance", "People are working harder", "Incidents are now less severe"]
    answer: 1
    why: Incident durations are very skewed, and eight is a small sample. One long incident in the earlier quarter can explain the whole change.
  - q: You added one-command rollback. What is the best evidence that it helped?
    options: ["The quarterly MTTR compared with last year", "The number of incidents", "The measured time to roll back, in drills and in real use", "The number of pages"]
    answer: 2
    why: Measure the step you changed. It has less noise and a direct link to your work. MTTR mixes it with everything else.
  - q: A colleague says "so MTTR in the availability formula is useless too". Is that right?
    options: ["Yes, it should be dropped from every formula and every report", "No, repair time is still a real design lever. The problem is using a small-sample average to judge change", "Yes, only MTBF matters", "No, MTTR is a fine target if reported weekly"]
    answer: 1
    why: Availability does depend on how fast you recover. That is different from inferring improvement from a handful of past durations.
sources:
  - title: "Štěpán Davidovič: Incident Metrics in SRE"
    url: https://sre.google/pdf/IncidentMeticsInSre.pdf
    note: Simulations on public incident data showing that MTTx cannot detect real improvements reliably
  - title: "InfoQ: VOID report on incident metrics"
    url: https://www.infoq.com/articles/incident-metrics-void/
    note: Skewed durations and no correlation found between duration and severity
---
Mean time to recovery feels like the honest number: lower is better, and everyone understands it. It is also built from a few events whose lengths vary enormously, which makes it mostly noise.

```predict
q: In a simulation, a tool cuts every incident by exactly 10%. Using one large company's real incident data, how often does measured MTTR fail to improve at all?
options: ["Never", "About 1 time in 100", "About 4 times in 10"]
answer: 2
why: In Davidovič's study it was 38% for one company, 40% for another and 20% for a third. The tool worked every time, and the average often said otherwise.
```

## Why the average misbehaves

Most incidents are short and a few are very long. In that study one company's incidents averaged 2 hours 26 minutes with a standard deviation of 5 hours 16 minutes. When the spread is more than twice the mean, the average follows whatever the worst one or two events did.

Here is the effect with made-up numbers. Seven incidents of 30 minutes and one of 8 hours average 86 minutes. Remove the long one and it is 30 minutes. Nothing about your practice changed. One thing did not happen.

The median does not rescue you, according to the same study. And the VOID project, which collects public incident reports, found durations heavily skewed and no correlation between how long an incident lasted and how severe it was.

A target makes it worse. People close tickets early, split incidents, or stop declaring small ones.

## Measure what you changed

| Question | Measure |
|---|---|
| Do we notice sooner? | time from the first failed request to the page, per incident |
| Can we undo quickly? | rollback duration, measured monthly in a drill |
| Are we more reliable for users? | error budget spent against target, over quarters |
| Do we learn? | repeat incidents of a class already reviewed, actions closed on time |
| Is on call sustainable? | pages per shift, night pages |

These are direct. A rollback that took 14 minutes and now takes 90 seconds needs no statistics.

Then read the incidents. Ten written accounts tell you more than one average of them, including which "incidents" were the same fault three times.

```size
small: Keep a list of incidents and what you changed. No metrics.
medium: Track time to detect and time to undo per incident, and look at each value, not the mean.
large: Report budget spend and distributions, never a single mean. If leadership insists on MTTR, show the individual points beside it.
```

## Where it still bites

The arithmetic of availability still holds: unavailability grows with how often you fail, how long it lasts and how many users are affected. Shortening any of them helps. You just cannot prove it from a quarter's average.

Counts have their own noise. Two incidents against four is not a halving you can bank.

## When to ignore this lesson

With thousands of similar, short, automated recoveries, such as replacing failed instances, the distribution is well behaved enough to average. The warning is about rare, varied incidents that humans handle.
