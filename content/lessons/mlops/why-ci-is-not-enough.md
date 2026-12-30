---
title: Your pipeline tests the code, and the data writes the behaviour
summary: Decide what to version, test and watch once part of your system's behaviour is learned from data.
level: design
minutes: 8
verified: 2026-12-31
terms: [model, training, feature, technical debt, CACE]
models: [what-changed, make-it-visible]
check:
  - q: A service that predicts delivery times starts giving much later real arrivals than it promises. There was no deploy, no config change and no error. What is the most likely kind of cause?
    options: ["A memory leak in the service", "An input changed its meaning or its distribution", "The CI pipeline skipped a test", "The model file slowly corrupted on disk"]
    answer: 1
    why: A model's output depends on the numbers it receives. An upstream change can alter them without touching your code. A model file does not wear out.
  - q: You want to be able to rebuild a model that is in production. Which set of records is enough?
    options: ["The Git commit of the training code", "The model file and its version number", "Code, data snapshot, configuration and environment", "The commit and the accuracy score"]
    answer: 2
    why: The model is the output of all four. With only the code, a rerun reads different data and gives a different model.
  - q: A colleague wants to remove one input from a model and calls it a small, safe change. What do you ask for?
    options: ["Nothing, removing an input cannot hurt", "A unit test for the removed code", "A retrain and a full evaluation, as for any new model", "A rollback plan for the database"]
    answer: 2
    why: Inputs are not independent inside a model. Taking one away changes how the others are used, so the result is a new model that needs the same checks.
sources:
  - title: "Sculley and others: Hidden Technical Debt in Machine Learning Systems"
    url: https://proceedings.neurips.cc/paper_files/paper/2015/file/86df7dcfd896fcaf2674f757a2463eba-Paper.pdf
    note: CACE, undeclared consumers, unstable data dependencies, and how little of a mature system is model code
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: Training as compilation, where the source is code and training data
---
In ordinary software, a person writes the rule. In machine learning, a program reads many past examples and works out the rule itself. The file it produces is the model. Making that file is called training, and each input it reads is called a feature: distance to the customer, orders waiting in the kitchen, hour of the day.

That one difference breaks a habit you rely on. Your pipeline can show that the code is correct and still ship a system that behaves wrongly, because part of the behaviour came from data that nobody reviewed.

```predict
q: Tiffin's delivery estimate runs the same container, config and model file as last month. Its answers have got much worse. Is that possible?
options: ["No, identical software gives identical results", "Yes, because the inputs and the world can change", "Only if the hardware is faulty", "Only if the model is retraining itself"]
answer: 1
why: The software is the same function. The numbers going into it, and the truth it is trying to guess, are not.
```

## A build with two kinds of source

Think of training as compilation, with code **and data** as the source. You would not build from a source file that someone else could edit at any time without review. A table that another team owns is exactly that.

So a release has four coordinates, and you need all four to say what is running:

- the code that prepared the data and trained the model
- the exact data it trained on
- the configuration: settings chosen before training, thresholds, the list of features
- the environment: libraries, base image, and drivers if there are GPUs

Change any one and you have a new system. The model file is the output, like a compiled binary. Keeping the binary and losing the other three leaves you unable to rebuild it or explain it.

## Nothing is a small change

Google engineers described this in 2015 and named the effect CACE: changing anything changes everything. A model mixes its inputs together. Add one, remove one, or let one drift, and the weight given to all the others can move.

The same paper lists debts that an operator will recognise:

| Debt | What it looks like at 3 a.m. |
|---|---|
| Unstable input | Another team "fixes" their number, and your model had learned the old, wrong one |
| Unknown consumers | Someone reads your scores from a table, so your improvement breaks them |
| Feedback loop | The model's own decisions shape the data it learns from next |
| Glue code | Most of the system moves data in and out. The paper puts model code at perhaps 5% of a mature system |

The last line is the good news. Most of the work is work you already know: pipelines, contracts, rollbacks, monitoring.

## What to add to what you have

Keep your CI and CD. Add three things.

1. **Checks on data**, as strict as the checks on code. See [data checks](/learn/mlops/data-checks).
2. **A gate for the model**, which compares a new one with the one in production before anything serves it. See [gates for models](/learn/mlops/gates-for-models).
3. **A measure of being right**, not only of being up. A service can answer every request in 40 ms and be wrong each time. See [drift](/learn/mlops/drift-without-panic).

```size
small: One model in a script. Put the script in Git, save a copy of the training data with a date, and log every prediction with its inputs. That is enough.
medium: A scheduled training job that writes down commit, data snapshot and image digest for every model. Data checks before training. A comparison with the current model before release.
large: Many models and many owners. Contracts with the teams that produce your inputs, access control on model outputs, and an inventory that names who answers for each model.
```

## Where it still bites

Recording all four coordinates does not give you the same model twice. Random starting values, thread ordering and data order can change individual predictions even when the overall score looks identical. Promise that you can trace a model to its inputs, and that a rerun lands within a stated tolerance. Promising identical bits is expensive and often impossible.

The second bite is ownership. Your infrastructure team is paged when the service is slow. Ask who is paged when it is wrong. If the answer is support tickets, you have found the gap.

## When to ignore this lesson

If a rule does the job, write the rule. "Distance times three minutes" has no training data, no drift and no retraining, and you can read it. Google's own list of ML advice starts by saying not to be afraid to launch without it.

A model you call through someone else's API is also different: you do not own its training. You still own your inputs, your prompt and your measure of quality, which [serving models](/learn/model-serving/quality-failures-are-silent) takes up.
