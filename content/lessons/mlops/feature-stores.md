---
title: A feature store is two databases and a promise, and you may only need the promise
summary: Decide between a feature store and a table by counting online models, shared features and freshness needs.
level: design
minutes: 8
verified: 2026-12-31
applies: Feast 0.69
terms: [feature store, offline store, online store, materialisation, freshness, Feast]
models: [smallest-version, count-the-pagers]
check:
  - q: One model, scored in a nightly batch, with features from your warehouse. Should you add a feature store?
    options: ["Yes, to prevent training and serving skew", "No, one query builds training and scoring data", "Yes, all ML systems need one", "Only an online store"]
    answer: 1
    why: Batch scoring can use the same query as training. There is no second path to keep in step and no low-latency read.
  - q: What does materialisation mean in a feature store?
    options: ["Training the model on the latest features", "Copying computed values into the serving store", "Deleting old features", "Writing a model card"]
    answer: 1
    why: Values are computed from history and then copied to a fast key-value store so that requests can read them.
  - q: The materialisation job stops on Friday. The online store keeps answering. What tells you?
    options: ["The error rate of the online store", "Latency", "An alert on the age of each feature", "CPU use"]
    answer: 2
    why: Old values are served quickly and successfully. Only their age is wrong.
sources:
  - title: "Feast: Introduction"
    url: https://docs.feast.dev/
    note: Offline and online stores, and what Feast says it does not do
  - title: "Feast: Point-in-time joins"
    url: https://docs.feast.dev/getting-started/concepts/point-in-time-joins
    note: Historical retrieval as of each row's time
  - title: "Feast releases on GitHub"
    url: https://github.com/feast-dev/feast/releases
    note: Version 0.69.0, December 2026
  - title: "Google: Rules of Machine Learning"
    url: https://developers.google.com/machine-learning/guides/rules-of-ml
    note: Logging the features used at serving time as the simpler answer to skew
---
A feature store solves a real problem. A model is trained on months of history and answers in milliseconds, and no one database is good at both. So the store keeps two: an **offline** store with full history for building training sets, usually your warehouse, and an **online** store with the latest value per customer or restaurant, usually a key-value database. A registry of definitions sits over them. The promise is that both sides mean the same thing by "orders in the last hour".

The promise is valuable. The machinery costs what any two databases and the jobs between them cost.

```predict
q: A restaurant's "average prep time, last hour" is computed every hour and copied to the online store. How old can the value be that a request reads?
options: ["Never more than a few seconds", "Up to about an hour plus the job's run time", "Exactly one hour", "It depends only on the model"]
answer: 1
why: A request just before the next run reads a value from the previous one. If you need it fresher, you need streaming, which is a much bigger step.
```

## What you would be running

```scene
caption: One definition feeds a history store for training and a latest-value store for serving.
nodes:
  src: { k: db, at: [1, 7], n: Source data }
  job: { k: pipeline, at: [4, 7], n: Feature job }
  off: { k: bucket, at: [8, 2], n: Offline store, sub: all history }
  on: { k: cache, at: [8, 12], n: Online store, sub: latest only }
  train: { k: model, at: [12, 2], n: Training }
  app: { k: server, at: [12, 12], n: Prediction }
links: [[src, job], [job, off], [job, on], [off, train], [on, app]]
```

Each arrow is something that can stop. The jobs have to be scheduled, backfilled and watched. The online store needs capacity: 2 million customers x 50 features x 8 bytes is 800 MB of values, several times that with keys and overhead, held in memory and replicated.

Feast, the best-known open-source one, is still before 1.0 (0.69 in December 2026). Its documentation is clear that it is not your pipeline tool or your warehouse. It sits on top of them.

## When to use a table

Count three things.

| Question | If the answer is | Then |
|---|---|---|
| Does any model read features while a customer waits? | No | A table in the warehouse |
| Do several models or teams reuse the same features? | No | A shared function and a table |
| Must values be fresher than your batch job gives? | No | A scheduled job writing to a database you already run |

With one online model, a job that writes one row per restaurant into Postgres or Redis **is** your online store. Add the discipline yourself: one function for the calculation, a timestamp on every row, an alert on its age, and a log of the values served. That log removes most skew without a new system, and it becomes your training data.

You have earned a feature store when several online models share features built from history, and teams keep rewriting the same ones with small differences.

```size
small: No. A query for training, the same query for scoring.
medium: A feature table refreshed by the scheduler you have, read by the app, with freshness alerts and served values logged.
large: A feature store, owned by a platform team, when reuse across online models is real. Budget for its on-call.
```

## Where it still bites

Changing a feature's definition under the same name silently changes every model that reads it, and it also breaks the history. Add `prep_time_v2`, move models one at a time, then retire the old one.

Missing values need a decision before launch. A new restaurant has no history. Choose a default that the training data also used.

Backfilling a new feature over two years of history can cost more than training the model. Price it before you promise it.

## When to ignore this lesson

If your cloud platform offers a managed feature store and your data already lives there, the cost of trying one is lower than the arithmetic above suggests. The questions about shared use still decide whether it stays.
