---
title: A model that looks brilliant offline has probably seen the answer
summary: Find the two ways training and serving disagree, inputs computed differently and knowledge from the future.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: Feast 0.69
terms: [training-serving skew, data leakage, point-in-time correctness, event time, as-of join]
models: [follow-one-request, what-changed]
check:
  - q: A fraud model scores far better in testing than any earlier one, then does badly in production. One feature is "chargebacks on this card in the last 30 days", joined from today's table. What happened?
    options: ["The model is too small for the problem", "The feature counted chargebacks from the future", "Production simply has less fraud", "The test set was too large"]
    answer: 1
    why: At the moment of payment those chargebacks did not exist yet. Training saw the future.
  - q: What is the most direct way to stop training and serving computing a feature differently?
    options: ["Retrain the model far more often", "Log the served features and train on those", "Use a larger model", "Add a canary stage"]
    answer: 1
    why: If training reads exactly what serving used, there is no second calculation to disagree.
  - q: A value for 1 May was corrected on 9 May. You build a training row for a decision made on 3 May. Which value belongs in it?
    options: ["The corrected one, because it is more accurate", "The one known on 3 May", "The average of both", "Neither, drop the row"]
    answer: 1
    why: The model will only ever have what is known at decision time. Train on that.
sources:
  - title: "Google: Rules of Machine Learning"
    url: https://developers.google.com/machine-learning/guides/rules-of-ml
    note: Rules 29, 31, 32 and 37 on logging served features, changing tables, shared code and measuring skew
  - title: "Feast: Point-in-time joins"
    url: https://docs.feast.dev/getting-started/concepts/point-in-time-joins
    note: As-of joins, TTL relative to each row, and filter_by_created_timestamp
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: The skew test, called perhaps the most important and least implemented
  - title: "Kapoor and Narayanan: Leakage and the reproducibility crisis in ML-based science"
    url: https://reproducible.cs.princeton.edu/
    note: Leakage as a widespread cause of over-optimistic results
  - title: "Uber: Raising the bar on ML model deployment safety"
    url: https://www.uber.com/us/en/blog/raising-the-bar-on-ml-model-deployment-safety/
    note: Representing missing values consistently between training and serving
---
A model learns from one calculation and answers with another. Training builds features from a warehouse, in big queries, after the fact. Serving builds them in application code, one request at a time, right now. Any difference between the two is called training-serving skew, and it raises no error.

```predict
q: Training code fills a missing kitchen queue with the average queue, 6. Serving code fills it with 0. What do live customers see when the queue is unknown?
options: ["An error", "The same estimate as in testing", "Estimates that are too short, with no error", "A slower response"]
answer: 2
why: The model reads 0 as an empty kitchen. It answers confidently and promises food too early.
```

## Two paths, one truth

The usual causes are ordinary bugs:

- Missing values filled differently.
- "Today" meaning local time in one path and UTC in the other.
- A window of 30 days in one place and one calendar month in the other.
- A joined table that changed between training and serving.

Three defences, in order of strength. **Log the features you served** and train on those logs. **Share the code** that turns raw facts into features, so there is one function and not two languages. **Compare**: for a sample of real requests, recompute the features the training way and count the differences.

```sql
select feature, count(*) filter (where served is distinct from offline) * 100.0 / count(*) as pct_diff
from skew_sample
where request_time > now() - interval '1 day'
group by feature
order by pct_diff desc;
```

A healthy result is near zero for each feature. The authors of the ML Test Score found this test among the least often built at Google, and perhaps the most important.

## Leakage: knowledge from the future

Leakage means training used something that will not be available when the model has to answer. The score in testing is wonderful, because the question came with the answer attached.

Its commonest form in production systems is a join. You have one row per past payment and want each card's chargeback count. A plain join takes the latest value, which may include the chargeback caused by the very payment you are trying to predict.

```scene
caption: A training row for a noon payment must not see a value written at six that evening.
nodes:
  row: { k: box, at: [2, 3], n: Payment row, sub: "time 12:00" }
  old: { k: db, at: [8, 3], n: Count at 11:00, sub: allowed, s: ok }
  new: { k: db, at: [8, 11], n: Count at 18:00, sub: from the future, s: hot }
links: [[old, row], [new, row, cut]]
```

The fix is a point-in-time join: for each row, take the newest value known at or before that row's time. In SQL it is a `LATERAL` join ordered by time, limit one. Feast does it for you, scanning back from each row's timestamp no further than the feature's time-to-live.

## Two clocks

Event time is when something happened. Created time is when your system learned it. A late or corrected record has an old event time and a new created time.

Filtering on event time alone lets the correction into the past. Feast does exactly that by default, and has an option, `filter_by_created_timestamp=True`, that also requires the value to have been written by the row's time. Not every offline store supports it, and those that do not raise an error.

The same trap hides in how you split data for testing. A random split lets the model train on Friday to predict Thursday. Split by time: train on the past, test on what came after, with a gap if labels arrive late.

```size
small: Compute features in one function, call it from both places, and test it with fixed inputs.
medium: Log served features. Build training sets from the logs where you can, and run the skew query daily where you cannot.
large: One feature definition that produces both paths, point-in-time joins in the platform so that nobody writes them by hand, and skew alerts per feature.
```

## Where it still bites

A new feature has no log yet. You either wait while logs accumulate, or compute history from other records with a second piece of code, which is skew by construction. Label it, and re-evaluate once real logs exist.

Leakage also hides in features that look innocent, such as a "status" column that is only set once the outcome is known. When one feature carries most of the model's skill, ask when it is written.

## When to ignore this lesson

If the model reads only what is in the request, such as the text of one message, and the same code prepares it in both places, there is little to skew. Test that code and spend your time elsewhere.
