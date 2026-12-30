---
title: A check nobody trusts gets muted, so block on little and block hard
summary: Choose which data checks stop a pipeline or a prediction, and agree a contract with whoever produces the data.
level: operate
minutes: 9
verified: 2026-12-31
terms: [data validation, data contract, schema, range check, silent failure]
models: [make-it-visible, what-changed, undo-first]
check:
  - q: A speed field silently changes from metres per second to km/h. Type, column name and row count are unchanged. Which check catches it?
    options: ["A schema check", "A check that the column is not null", "A range or distribution check on the values", "A check that the service returns 200"]
    answer: 2
    why: The shape of the data is identical. Only the values moved, by a factor of 3.6.
  - q: The same event happens. Why does rolling back to the previous model not help?
    options: ["Old models cannot be loaded", "Both versions read the same broken input", "Rollback takes too long to matter", "The previous model was trained on km/h"]
    answer: 1
    why: The fault is in what goes into the model. Any version that reads that feed is wrong in the same way.
  - q: A volume check fails the pipeline every Sunday because Sunday has fewer orders. What do you do?
    options: ["Delete the check, since it is wrong one day in seven", "Compare with the same weekday, so only real gaps fail", "Turn every check into a warning so that nothing blocks", "Retry the pipeline until it passes"]
    answer: 1
    why: A check that cries every week will be switched off. Fix the comparison and keep it blocking.
sources:
  - title: "Breck and others: The ML Test Score"
    url: https://storage.googleapis.com/gweb-research2023-media/pubtools/4156.pdf
    note: Expectations in a schema, invariants in training and serving, and notification of dependency changes
  - title: "Google: Rules of Machine Learning"
    url: https://developers.google.com/machine-learning/guides/rules-of-ml
    note: Silent failures from stale tables and falling feature coverage
  - title: "dbt: severity, error_if and warn_if"
    url: https://docs.getdbt.com/reference/resource-configs/severity
    note: Thresholds that decide whether a data test warns or fails
  - title: "Fivetran: stewardship of the Great Expectations community and GX Core"
    url: https://www.fivetran.com/press/fivetran-to-become-steward-of-the-great-expectations-open-source-community-and-gx-core-project
    note: Announced state of GX Core in May 2026
  - title: "Google Developers Blog: What's new in TensorFlow 2.22"
    url: https://developers.googleblog.com/whats-new-in-tensorflow-222/
    note: TensorFlow is on critical fixes and dependency updates
---
If you came from [the silent model incident](/incident/silent-model), you have seen the whole problem. Tiffin's maps team changed road speeds from metres per second to km/h. A road at 8 now read about 30, so every road looked almost four times as fast and every delivery promise came out too early. The service answered in 40 ms with no errors.

Rolling back the model changed nothing, because both versions drank from the same tap. Retraining would have taught the mistake to the next version. What stopped the harm was a plain rule that needed no speed, and what ended it was converting the value and refusing impossible ones.

```predict
q: Which single check, placed where the estimate service reads the speed, would have told you within minutes?
options: ["The field must be a number with no text in it", "The field must not be empty", "The median speed must be normal for a city street", "The service must answer within 100 ms"]
answer: 2
why: The first two pass with km/h. A city road speed of 30 metres per second is 108 km/h, and no median of city streets is that.
```

## What to check

A model will accept any number of the right type. So the checks have to know what the numbers mean.

| Check | Catches |
|---|---|
| Schema: columns and types | Renamed or dropped fields |
| Range and allowed values | Unit changes, impossible values, new categories |
| Null rate per column | An upstream job that half failed |
| Row volume against the same weekday | Missing partitions, double loads |
| Freshness | A table that stopped updating |
| Join coverage | A feature that was present for 90% of rows and is now 60% |

The freshness and coverage rows matter most because they make no noise. Google's Rules of ML describes a table that was stale for six months while the system kept working, a little worse each week.

## Block, quarantine or warn

Every check needs one of three answers, chosen in advance.

- **Block**: stop the run or refuse the input. For things that make the output wrong: schema, impossible values, empty partitions.
- **Quarantine**: set the bad rows aside and continue, with a limit on how many.
- **Warn**: record it and tell the owner in working hours.

Keep the blocking list short. If it fires for harmless reasons twice, someone will add a flag to skip it, and it will stay skipped.

```python
# run before training, and on a sample of live requests
speed = batch["road_speed_mps"]
assert speed.notna().mean() > 0.98, "speeds missing"
assert 1 < speed.median() < 20, f"median speed {speed.median():.1f} m/s is not a city street"
assert (speed > 45).mean() < 0.001, "speeds above 160 km/h"
```

Twenty lines like these, or SQL tests in the tool you already run, beat a platform you have not adopted. In dbt you can set `warn_if` and `error_if` thresholds per test. GX Core offers the same idea in Python, and Fivetran announced in May 2026 that it would take on stewardship of the project. TensorFlow Data Validation can infer a schema for you, but TensorFlow is now on fixes and dependency updates, so weigh that before starting anything new around it.

At serving time you cannot stop the world. Decide per feature what happens to a bad value: use a default, drop to a rule, or refuse the request.

## Contracts

A contract is an agreement with the producer: these fields, these units, these limits, this much notice before a change. It lives next to their code and their CI checks it, so the unit change fails their build instead of your predictions. Name the unit in the field, `speed_mps`, and a change becomes a new field.

The ML Test Score also asks that you hear about changes in what you depend on. Subscribing to the other team's change notices is cheap and works.

```size
small: Five assertions at the top of the training script and a fallback when a live value is missing or absurd.
medium: Blocking checks on schema, ranges, volume and freshness in the pipeline. A sample of live inputs checked hourly. A written contract for the two or three inputs that matter most.
large: Contracts enforced in producers' CI, checks generated from them, owners per dataset, and a way to quarantine one source without stopping the rest.
```

## Where it still bites

Checks find what you predicted. A change that stays within range, such as distances now measured by road instead of straight line, passes all of them. That is why you also compare predictions with what really happened, covered in [drift without panic](/learn/mlops/drift-without-panic).

## When to ignore this lesson

For a one-off analysis, look at the data by eye and be done. And do not validate a hundred columns equally. Spend the blocking checks on the features the model leans on, and let the rest warn.
