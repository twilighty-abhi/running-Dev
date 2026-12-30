---
title: A better average can hide a broken city, so gate on slices
summary: Build a gate that tests data, code and behaviour, and blocks a model that wins on average and fails a group.
level: design
minutes: 10
verified: 2026-12-31
terms: [validation gate, slice, baseline, ML Test Score, behavioural test]
models: [numbers-before-opinions, blast-radius]
check:
  - q: A new model is 1% more accurate overall and far worse for one country that is 2% of traffic. What should the gate do?
    options: ["Pass, the average improved", "Block, because a slice fell past its limit", "Pass with a warning in the log", "Retrain until the average is higher"]
    answer: 1
    why: The average hides small groups. A limit per slice is the only thing that sees this.
  - q: Each new model may be at most 0.5% worse than the current one. Ten releases later quality has fallen 4%. What was missing?
    options: ["A faster pipeline, so releases are smaller", "A fixed floor or an old reference model", "More shadow traffic before each release", "A bigger test set"]
    answer: 1
    why: Comparing only with the previous version lets small losses add up. A fixed reference stops the slide.
  - q: In the ML Test Score, a system scores 5, 4, 4 and 0.5 in the four groups. What is its score?
    options: ["13.5", "3.4", "5", "0.5"]
    answer: 3
    why: The final score is the lowest group, so effort goes to the weakest area.
sources:
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: 28 tests, scoring, slices, loading in the production server, slow degradation
  - title: "Ribeiro and others: Beyond Accuracy, behavioral testing with CheckList"
    url: https://arxiv.org/abs/2005.04118
    note: Tests of behaviour, such as invariance and direction
  - title: "Google: Rules of Machine Learning"
    url: https://developers.google.com/machine-learning/guides/rules-of-ml
    note: Testing the plumbing separately from the learning
---
A trained model always looks finished. It loads, it answers, and it has a score. A gate is the automated step that decides whether that is enough, and it can say no without a meeting. It is your required status check, for the model.

```predict
q: A new delivery model has a lower average error than the current one, 4.1 minutes against 4.3. Is that enough to release it?
options: ["Yes, a lower error is always the better model", "No, groups, speed and loading are unchecked", "Yes, as long as the training job succeeded", "No, averages are never useful"]
answer: 1
why: One number can improve while a neighbourhood gets much worse, or while the model no longer loads in the server.
```

## Three things to test

**Data**, before training. The [checks](/learn/mlops/data-checks) from earlier.

**Code**, on every change. Feature functions with fixed input and expected output. One training step on a few rows, to see the error fall. A full run of the pipeline on a small sample, so that the plumbing is tested without waiting hours.

**Behaviour**, on every candidate model. These need no correct answers, only common sense written down:

```python
def test_farther_is_not_faster(model, order):
    near = model.predict(order | {"km": 2.0})
    far  = model.predict(order | {"km": 6.0})
    assert far >= near

def test_name_does_not_matter(model, order):
    assert model.predict(order | {"name": "Asha"}) == model.predict(order | {"name": "John"})
```

## The gate

| Check | Example limit |
|---|---|
| Beats a simple baseline | Error below "distance x 3 minutes" |
| Not worse than the current model, same recent test period | Within 1% |
| No important slice degrades | No city more than 5% worse, none above 8 minutes error |
| Has not slid over many releases | Within 5% of a fixed reference model |
| Loads and answers in the production server image | All sample requests succeed |
| Fits the budget | Latency and memory under limits |

The limits are examples; yours come from what a wrong answer costs. Use both kinds: a relative limit catches a sudden drop, a fixed floor catches the slow slide.

A slice is any group you evaluate on its own: city, device, new customers, night orders. Choose them from where harm would fall, not from what is easy to query. Where a model decides things about people, slice by the groups the law and your conscience care about.

```bash
python evaluate.py --candidate eta:8 --champion eta:7 \
  --test-period 2026-12-01..2026-12-21 --slices city,hour_band --fail-on-breach
```

The script is yours to write. It should exit non-zero and print which row of the table failed.

## A score for the whole system

The ML Test Score, from Google, lists 28 tests in four groups: data, model, infrastructure and monitoring. A test done by hand with results shared earns half a point, automated earns one. Your score is the **lowest** of the four group totals. Zero means a research project. It is a good afternoon's audit, because it points at the weakest group and not at your favourite.

```size
small: Beats the baseline, loads in the real server, and five behaviour tests. Run them by hand if you must, but write the result down.
medium: The gate as a pipeline step with slice limits. Releases blocked automatically, overrides recorded with a name.
large: Gate templates per risk level, slices reviewed by the owners of each market, and the test score tracked per model.
```

## Where it still bites

A small slice is noisy. Fifty orders in a new town can swing 20% from luck. Set a minimum count, below which the gate reports instead of blocking.

The test period goes stale. If it includes a festival week, models that learned the festival look better than they are. Move the window forward, and keep the fixed reference so that you still notice the slide.

A gate measures the past. It cannot say how customers will react, which is what [a careful rollout](/learn/mlops/rolling-out-a-model) is for. The same idea for language models, where there is no single right answer, is in [evals as gates](/learn/model-serving/evals-as-gates), and [the serving capstone](/capstones/serve-a-model) has you build a small one.

## When to ignore this lesson

A model whose output a person reads and can reject, such as a suggested tag, needs a light gate. Put the weight where the model acts on its own.
