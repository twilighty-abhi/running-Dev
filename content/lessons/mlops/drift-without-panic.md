---
title: Drift is smoke, so ticket it and page on what hurts
summary: Measure how inputs and predictions move, cope with truth that arrives late, and alert only on what someone should act on.
level: diagnose
minutes: 11
verified: 2026-12-31
applies: Evidently (documentation current at the end of 2026)
terms: [data drift, concept drift, prediction drift, label, label delay, PSI, calibration]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: Inputs look exactly as they did last year. Fraudsters have changed tactics and the model misses them. What kind of change is this?
    options: ["Data drift", "Concept drift", "Training-serving skew", "A stale cache"]
    answer: 1
    why: The inputs did not move. What they mean for the outcome did, and only outcomes reveal it.
  - q: You test 200 features every day at a 5% significance level. Nothing has changed. How many alerts do you expect?
    options: ["None", "About 1", "About 10", "About 100"]
    answer: 2
    why: Each test has a 5% chance of a false alarm, and 5% of 200 is 10.
  - q: A model predicts whether a loan is repaid. The truth takes 12 months. What can you watch this week?
    options: ["Accuracy on the loans that were approved this week", "Inputs, prediction spread and early missed payments", "Nothing until next year", "Only server latency"]
    answer: 1
    why: You watch proxies now and confirm with real labels later.
sources:
  - title: "Evidently: Data drift, how it works"
    url: https://docs.evidentlyai.com/metrics/explainer_drift
    note: Default tests change with sample size, and null values need their own test
  - title: "du Pisanie and others: A critical review of population stability testing in credit risk scoring"
    url: https://arxiv.org/pdf/2303.01227
    note: The PSI formula, the 0.1 and 0.25 bands, and why fixed bands are hard to justify
  - title: "NannyML: Performance estimation"
    url: https://nannyml.readthedocs.io/en/stable/how_it_works/performance_estimation.html
    note: Estimating performance without labels, and that it does not handle concept drift
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: Prediction bias, slow and sudden regressions, and labels from human raters
---
A **label** is the correct answer, learned after the prediction: the time the food really arrived, whether the payment really was fraud. **Label delay** is how long you wait for it. That delay decides almost everything about monitoring a model.

While you wait, you can watch whether things look different from before. That is drift. Different is not the same as wrong, and treating it as wrong is how drift dashboards get muted.

```predict
q: Orders from a new district start this week and the distance feature shifts. The model handles long distances well. What should happen?
options: ["Page the on-call engineer to look at the shift now", "Open a ticket and check outcomes in the new district", "Retrain immediately", "Roll back the model"]
answer: 1
why: The inputs moved for a known reason. Whether quality moved is the question, and nothing is on fire.
```

## Name what moved

| Name | What moved | Can you see it without labels? |
|---|---|---|
| Data drift | The inputs | Yes |
| Prediction drift | The model's outputs | Yes |
| Concept drift | The relationship between input and truth | No |
| Skew | Training against serving, not then against now | Yes, by comparing |

## A score, and its limits

A common score for "how different is this week's distribution" is the population stability index, PSI. Cut a feature into bins, compare the share in each, and add up `(now - before) x ln(now / before)`.

Say distances were 50% short, 30% medium, 20% long, and are now 30, 30, 40:

`(0.3 - 0.5) x ln(0.3/0.5) + 0 + (0.4 - 0.2) x ln(0.4/0.2) = 0.10 + 0.14 = 0.24`

The bands usually quoted are under 0.1 stable, 0.1 to 0.25 look, above that act. They are habit more than statistics: how much PSI moves by chance depends on the number of bins and the sample size. Set your limit from your own quiet weeks.

Significance tests have the opposite problem at scale. With millions of rows, a change too small to matter is "significant". This is why Evidently switches its default for numbers from a statistical test to a distance measure above 1,000 reference rows. Its drift tests also ignore a rise in empty values unless you ask, so watch null rates separately.

And many features mean many alarms. 200 features at a 5% level is about 10 a day when nothing has changed.

## When labels are late

Use what arrives sooner.

- **Early signs.** A missed first payment, long before default.
- **Bias.** The average prediction against the average outcome, per slice. Probabilities are calibrated when the things given 0.9 happen 90% of the time.
- **A reviewed sample.** People label a few hundred cases a week.
- **Estimated performance.** NannyML can estimate accuracy from the model's own probabilities. It assumes they are well calibrated, and it cannot see concept drift.

## Alerts that work

Page on what is broken now and has an action: the service is down, a feature is stale or mostly empty, the model suddenly says yes to twice as many as usual. Ticket drift. Review real outcomes on a calendar, by slice, as they arrive.

```sql
select date_trunc('week', predicted_at) as week, city,
       avg(actual_minutes - predicted_minutes) as bias,
       avg(abs(actual_minutes - predicted_minutes)) as error
from predictions join deliveries using (order_id)
group by 1, 2 order by 1, 2;
```

Compare with the same weekday or week, or Saturday will page you each Saturday. And alert when predictions stop being logged: a silent monitor looks like a calm one.

```size
small: Once a week, read the query above and a few of the worst predictions.
medium: Daily checks on null rates, freshness and prediction spread. A weekly report of outcomes by slice with a named reader.
large: Per-model owners, alerts generated from feature importance, and one place where input, prediction and outcome can be joined.
```

## Where it still bites

A slow decline never crosses a day-to-day threshold. Compare with the quality at launch as well as with last week. [The retrain decision](/incidents/retrain-now) is what often follows.

Some predictions change their own labels. If a fraud model blocks a payment, you never learn whether it was fraud.

## When to ignore this lesson

If labels arrive in seconds, such as whether a suggestion was clicked, skip the drift statistics and watch the outcome directly.
