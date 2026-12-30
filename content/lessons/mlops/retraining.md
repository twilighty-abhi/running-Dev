---
title: A retrain produces a candidate, never a release
summary: Choose what starts a retrain, stop bad data and feedback loops from teaching the next model, and keep the gate in the path.
level: design
minutes: 9
verified: 2026-12-31
terms: [retraining, continuous training, feedback loop, training window, warm start]
models: [trigger-or-loop, what-changed, undo-first]
check:
  - q: Quality drops on Tuesday. An automatic retrain is one click away. What do you check first?
    options: ["Whether the GPU is free", "Whether the input data is what it should be", "Whether a bigger model exists", "Whether last year's model was better"]
    answer: 1
    why: If the data is broken, retraining learns the fault and makes it permanent.
  - q: Labels take 30 days. You retrain today. What is the newest order the model can learn from with its true outcome?
    options: ["Yesterday's", "One from about 30 days ago", "One from a year ago", "Today's"]
    answer: 1
    why: Anything newer has no label yet. Treating it as "not fraud" teaches the model something false.
  - q: A recommender only shows popular dishes, then trains on what was clicked. What happens over months?
    options: ["It slowly discovers new dishes", "It narrows, as unseen dishes get no clicks", "Its ranking becomes random", "Nothing changes"]
    answer: 1
    why: The model creates its own evidence. Some traffic has to be free of its choices.
sources:
  - title: "Google Cloud: MLOps, continuous delivery and automation pipelines in machine learning"
    url: https://docs.cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning
    note: Retraining triggers, and data validation that stops a run on schema skew
  - title: "Sculley and others: Hidden Technical Debt in Machine Learning Systems"
    url: https://proceedings.neurips.cc/paper_files/paper/2015/file/86df7dcfd896fcaf2674f757a2463eba-Paper.pdf
    note: Direct and hidden feedback loops, randomisation and isolation
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: Measuring the effect of staleness with an age against quality curve
  - title: "Google: Rules of Machine Learning"
    url: https://developers.google.com/machine-learning/guides/rules-of-ml
    note: Knowing how quality falls with model age
---
The world moves and models do not. Retraining, building a new model from newer data, is the normal repair. Once it runs automatically it is called continuous training.

The mistake is to wire the new model straight into production. You have then built a path from any upstream accident to your customers that no person crosses.

```predict
q: A nightly job retrains and releases automatically. One afternoon a bug marks every order "on time". What happens?
options: ["The pipeline fails", "Tonight's model learns that nothing is ever late, and ships", "The old model is kept automatically", "Nothing, one day is too little"]
answer: 1
why: The data is well formed and wrong. Without checks on label rates and a gate, training succeeds.
```

## What starts it

| Trigger | Good | Weak |
|---|---|---|
| Schedule | Simple, keeps the pipeline working | Too often or too late |
| Enough new data | Follows how much there is to learn | Volume says nothing about quality |
| Quality drop | Aims at the real problem | Needs labels |
| Drift | Early | Noisy, and retraining may not help |
| Known event | Launch, price change, new market | Someone has to remember |

Start with a schedule, chosen from evidence. Take models of different ages and score them all on last week. The resulting curve says how fast quality falls with age. If a model three months old is as good as a fresh one, monthly is plenty. Keep quality drop as the second trigger.

## Guardrails

The order is fixed: **check the data, train, gate, release carefully.** Every step can stop the chain, and stopping means the current model stays.

Add checks that only matter when the machine is teaching itself:

- The share of positive labels is in its usual range.
- The row count is normal for the window.
- Known bad periods are excluded. Keep that list in Git.
- The new model does not answer nearly the same thing for everyone.
- There is a limit on automatic releases, for example none when the last one was rolled back.

## Which data

A **sliding window**, say the last six months, follows change and forgets rare events. An **expanding window** remembers and drags old habits along. Choose by testing both on recent weeks.

Only use rows whose labels have had time to arrive. With a 30-day delay, today's training set ends a month ago.

A **warm start** continues from the previous model and is cheaper. It also carries forward whatever that one learned wrongly and is harder to rebuild. Train from scratch now and then.

## The loop you built yourself

A model influences the data it later learns from. Restaurants shown first get the orders, and the orders say they deserve to be first. Declined customers never produce repayment records.

The retrained model looks excellent on this data, because it wrote it. Keep a small share of traffic ordered at random or by a simple rule, mark it, and use it to judge every candidate. It costs a little revenue and it is the only unbiased mirror you have.

```size
small: Retrain by hand when a monthly look at outcomes says so. Run the pipeline each quarter even if you keep the old model, so that it still works.
medium: Scheduled retraining that registers a candidate, a gate, and a person who presses promote.
large: Automatic promotion only for models with fast labels, strong gates and automatic rollback. Holdout traffic for anything that shapes its own data.
```

## Where it still bites

Retraining cannot fix a changed meaning. If speeds arrive in a new unit, a model trained on a mix of old and new is wrong for both. Fix the data, then decide what to do with the mixed period.

It also resets behaviour that others tuned around: a threshold, a team's sense of what a score of 0.8 means. Check thresholds at every release.

## When to ignore this lesson

A model with no drift to speak of, reading a physical process that does not change, may run for years. Keep the pipeline alive and leave the model alone. A working old model is not debt by itself.
