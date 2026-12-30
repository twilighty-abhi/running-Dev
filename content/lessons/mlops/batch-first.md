---
title: If the answer can be computed last night, do not serve it live
summary: Choose batch, online or streaming for a model, and how much automation it has earned.
level: design
minutes: 8
verified: 2026-12-31
terms: [batch scoring, online inference, streaming, maturity level, inference]
models: [smallest-version, count-the-pagers, numbers-before-opinions]
check:
  - q: A model ranks which of your customers may stop ordering. Marketing emails them once a week. How do you run it?
    options: ["A weekly batch job that writes a table", "An online service with a 50 ms target", "A consumer on the order event stream", "A model inside the mobile app"]
    answer: 0
    why: The inputs are known ahead and the answer is used weekly. A service or a stream adds things that can fail and buys nothing.
  - q: A nightly scoring job fails halfway and nobody notices for four days. What did the design miss?
    options: ["A faster machine", "An alert on the age of the output table", "An online fallback model", "A canary release"]
    answer: 1
    why: Batch fails quietly by leaving old answers in place. The thing to watch is how old the answers are, whatever the job reported.
  - q: A team has one model, retrained by hand twice a year, with results that take three months to check. They plan automatic retraining and release on any detected change. What do you say?
    options: ["Good, more automation is always more mature", "Build it, but retrain hourly", "Automate the training run and keep a person at the release", "Remove the model"]
    answer: 2
    why: A repeatable pipeline is worth having. Automatic release is not, when you cannot tell for three months whether the new model is right.
sources:
  - title: "Google Cloud: MLOps, continuous delivery and automation pipelines in machine learning"
    url: https://docs.cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning
    note: Levels 0, 1 and 2, and deploying a training pipeline rather than a single model
  - title: "Microsoft: MLOps maturity model"
    url: https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/mlops-maturity-model
    note: Five levels from no MLOps to full automated operations
  - title: "Google: Rules of Machine Learning"
    url: https://developers.google.com/machine-learning/guides/rules-of-ml
    note: Launching without ML, and knowing how fast quality falls with model age
---
Using a model to get an answer is called inference. You can do it at three moments: ahead of time in a batch, when a request arrives, or as events flow past. Teams reach for the second because it looks like the real thing. It is also the one that puts a model in the path of every customer request.

```predict
q: Tiffin wants to show an expected preparation time for each of 2,000 restaurants, for each hour of the day. One prediction takes 5 ms on one CPU core. What does it cost to compute all of them every night?
options: ["About four seconds", "About four minutes", "About four hours", "It needs a GPU cluster"]
answer: 1
why: 2,000 x 24 is 48,000 predictions. At 5 ms each that is 240 seconds on one core. The app then reads a row from a table.
```

## Three ways to run a model

| Mode | What happens | Choose it when | How it fails |
|---|---|---|---|
| Batch | A job scores everything on a schedule and writes a table | Inputs are known ahead and hours of staleness are fine | Half-written output, or old scores served for weeks |
| Online | A service answers each request | An input exists only at request time, such as what is in the basket | Slow or down, in the customer's path |
| Streaming | A consumer scores events from a log | You must act within seconds, but nobody is waiting on the line | Lag, replays, the same action taken twice |

Batch has properties you want. You can look at the whole output before anyone sees it. Rollback means pointing back at yesterday's table. When the job fails, customers get slightly old answers instead of an error.

The last of those is also the danger. Alert on the age of the table, not only on the job's exit code.

```python
age_hours = db.scalar("select extract(epoch from now() - max(scored_at))/3600 from prep_estimates")
assert age_hours < 26, f"estimates are {age_hours:.0f} h old"
```

Many products need two halves: a batch job for the slow facts (how busy this kitchen usually is at 8 p.m.) and a small online step for the facts of this request. Keep the online half as thin as you can. When you do need a server in front of a model, [the model serving part](/learn/model-serving/anatomy-of-a-prediction) covers it.

## How much automation

Two well-known ladders describe maturity. Google has three levels: 0 is manual, with a model file handed over to engineers. 1 is an automated training pipeline, which you deploy instead of a single model. 2 adds CI and CD for the pipeline itself. Microsoft splits the same ground into five steps, ending with drift or falling quality triggering retraining.

Use them as a list of what exists, not as a score to raise. Maturity belongs to a model, not to a company. A quarterly credit model with a person at the gate can be exactly right. Full automation on a model whose truth arrives in three months releases mistakes long before you can see them.

Two questions decide how far to climb. How fast does quality fall as the model ages? Rules of ML suggests you find out: a day, a week, a quarter. And how fast do you learn that a prediction was wrong? Automate training as far as the first answer demands, and release only as far as the second allows.

```size
small: Start with a rule, or a scheduled script that writes a table. Record what was predicted, so you can check it later.
medium: One scheduled pipeline with data checks and a gate, batch scoring by default, and one online service only where a request-time input forces it.
large: A paved path for batch and online, templates for pipelines, and shared monitoring. Each model owner states its mode, its freshness target and what happens without it.
```

## Where it still bites

Batch jobs that score every user waste most of their work when few users return. At millions of users the table and the job both grow, and computing on first visit and caching the answer can be cheaper.

Streaming looks like a middle ground and is often the hardest of the three, because you take on a log, ordering and replays as well as a model.

Whatever you choose, decide the answer you give when the model gives none: a rule, yesterday's value, or nothing shown. Write it before the first release.

## When to ignore this lesson

If the product is the prediction made now, such as blocking a card payment while the customer waits, start online. Precomputing cannot see the payment that has not happened yet. Spend the saved argument on the fallback instead.
