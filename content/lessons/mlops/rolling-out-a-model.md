---
title: Shadow shows that it runs, and only live traffic shows that it helps
summary: Pick shadow, canary or A/B for what you need to learn, size the test, and roll back the model together with what travels with it.
level: design
minutes: 10
verified: 2026-12-31
applies: KServe 0.21
terms: [shadow deployment, canary, A/B test, champion, challenger, rollback, bandit]
models: [blast-radius, undo-first, numbers-before-opinions]
check:
  - q: A shadow model runs for a week with sensible outputs and good latency. What do you still not know?
    options: ["Whether it loads in the production server", "Whether it changes what customers actually do", "Whether it can handle the live input", "Whether it uses too much memory"]
    answer: 1
    why: Nobody acted on its answers, so it could not change what anyone did.
  - q: About 20% of visits end in an order. You want to detect a change of 1 percentage point. Roughly how many visits per group?
    options: ["About 250", "About 2,500", "About 25,000", "About 2.5 million"]
    answer: 2
    why: 16 x 0.2 x 0.8 / 0.01 squared is 25,600.
  - q: You roll back a model and errors continue. The new release also added a feature and changed the decision threshold. What did you miss?
    options: ["The old model needs much more memory than new", "The threshold and features had to go back too", "Rollback never works for models", "The registry was not restarted"]
    answer: 1
    why: The old model was tuned for the old inputs and cut-off. Release and revert them as one unit.
sources:
  - title: "Amazon SageMaker: Testing models with shadow variants"
    url: https://docs.aws.amazon.com/sagemaker/latest/dg/model-shadow-deployment.html
    note: A candidate receives live requests to validate it
  - title: "KServe: Canary rollout example"
    url: https://kserve.github.io/website/docs/model-serving/predictive-inference/rollout-strategies/canary-example
    note: Percentage canary in an InferenceService, and promoting or removing it
  - title: "Uber: Raising the bar on ML model deployment safety"
    url: https://www.uber.com/us/en/blog/raising-the-bar-on-ml-model-deployment-safety/
    note: Backtests, shadow testing, gradual rollout and automatic rollback
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: Canarying before serving, and practising rollback outside emergencies
  - title: "Sculley and others: Hidden Technical Debt in Machine Learning Systems"
    url: https://proceedings.neurips.cc/paper_files/paper/2015/file/86df7dcfd896fcaf2674f757a2463eba-Paper.pdf
    note: Feedback loops, and keeping some data free of the model's influence
---
You release a model for two separate reasons to worry. It might break, and it might work perfectly while making worse decisions. No single rollout pattern answers both.

```predict
q: You send the same live requests to the old model and a new one, and use only the old one's answers. What can this prove?
options: ["That the new model brings in more sales", "That it runs on live input, fast and sanely", "That customers prefer it", "That it is fair"]
answer: 1
why: This is a shadow. It risks nothing and so cannot measure any effect on people.
```

## Choose by the question

| Pattern | Answers | Cannot answer |
|---|---|---|
| Backtest on past data | Would it have scored better? | Anything about today's inputs |
| Shadow | Does it run on live input, fast enough, with sane answers? | The effect of acting on them |
| Canary | Is there obvious harm on a small share? | Small effects, or slow ones |
| A/B test | Did it change the business measure? | Nothing quickly |

Uber describes this order for its critical models: backtest, shadow, then a gradual rollout with automatic rollback on errors, latency and resource use.

A bandit, which shifts traffic towards the better model while the test runs, is a later step. It struggles when results arrive days after the decision, and it is harder to explain afterwards.

With KServe in standard mode, a canary is a few lines in the same resource:

```yaml
spec:
  predictor:
    model: { modelFormat: { name: sklearn }, storageUri: "gs://tiffin-models/eta/7" }
  canary:
    - trafficPercent: 10
      predictor:
        name: v8
        model: { name: kserve-container, modelFormat: { name: sklearn }, storageUri: "gs://tiffin-models/eta/8" }
```

This is a fragment of an `InferenceService`. The routing mechanics of canaries are in [canary size](/learn/safe-delivery/canary-size), and you can practise choosing waves in [the rollout planner](/labs/rollout-planner).

## Size the A/B test

A rough rule for 80% power at the usual 5% threshold: visits per group ≈ 16 x p x (1 - p) / d², where p is the current rate and d the change you want to see.

With p = 0.2 and d = 0.01, that is 25,600 per group. At 4,000 visits a day split in two, it takes 13 days. Want to see half a point? Four times as long. Run whole weeks, so that each group gets the same mix of days.

## What rolls back together

A model is rarely alone. Before release, write down what must go back with it:

- The features it reads. Is the old set still being produced?
- Thresholds and post-processing.
- Any search index built from its outputs, for models that turn text into vectors. An old model cannot query a new index.
- Data it wrote that will enter the next training set. Mark that window.

Then keep one more step below every model: a rule or a default, for the day when all versions are wrong because the input is wrong.

```size
small: Replace the model, watch a handful of real answers, keep the previous file and the one line that restores it.
medium: Shadow for a few days, then a canary with alerts on errors, latency and the spread of predictions. A/B only for changes that are meant to move a business number.
large: Shadow by default in the release path, staged rollout with automatic rollback, and a holdout group that no new model touches.
```

## Where it still bites

The current model chooses what you can learn. If it declines a loan, you never find out whether that person would have repaid, so a shadow candidate cannot be judged on those cases. Keeping a small random share that the model does not control gives you honest data, at a price you must be willing to pay.

One user should stay in one group. If the estimate changes between two refreshes, you measure confusion.

## When to ignore this lesson

A batch model whose whole output you can inspect before use needs no traffic splitting. Compare the two tables, look at the biggest differences, and switch.
