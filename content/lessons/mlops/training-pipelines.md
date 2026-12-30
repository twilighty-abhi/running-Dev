---
title: Use the orchestrator you already run, and make every step safe to repeat
summary: Write training steps that survive retries and backfills, and choose an orchestrator without adopting a second one.
level: operate
minutes: 10
verified: 2026-12-31
applies: Airflow 3.4, Kubeflow Pipelines 2.18
terms: [pipeline, DAG, orchestrator, idempotent, backfill, caching, Airflow, Dagster, Prefect, Argo Workflows]
models: [smallest-version, count-the-pagers, one-change-at-a-time]
check:
  - q: A step appends yesterday's orders to a training table. It fails after writing and is retried. What do you have?
    options: ["The correct table", "Yesterday's orders twice", "An empty table", "A schema error"]
    answer: 1
    why: Appending is not safe to repeat. Overwrite the partition for that date and a retry gives the same result.
  - q: A step is cached on the text of its query, "select the last 30 days". The next night the pipeline reports success in seconds. What happened?
    options: ["The database got faster", "The cached result from an earlier night was reused", "The query returned no rows", "The step was skipped by an error"]
    answer: 1
    why: The inputs the cache saw did not change, although the data did. Pass the date or snapshot in as an input.
  - q: Your data team runs Airflow well. You need a weekly training job with five steps. What do you do?
    options: ["Install Kubeflow Pipelines", "Write it as an Airflow DAG", "Write your own scheduler", "Trial three orchestrators"]
    answer: 1
    why: It can express the job, and somebody already upgrades and watches it. A second orchestrator is a permanent extra cost.
sources:
  - title: "Apache Airflow: Best practices"
    url: https://airflow.apache.org/docs/apache-airflow/stable/best-practices.html
    note: Treat tasks like transactions, upsert, work on a specific partition, avoid now()
  - title: "Apache Airflow: Dag runs"
    url: https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dag-run.html
    note: Data intervals, and catchup off by default
  - title: "Apache Airflow: Supported versions"
    url: https://airflow.apache.org/docs/apache-airflow/stable/installation/supported-versions.html
    note: 3.4.1 current, 2.x end of life since April 2026
  - title: "Kubeflow Pipelines: Use caching"
    url: https://www.kubeflow.org/docs/components/pipelines/user-guides/core-functions/caching/
    note: Caching is on by default and keyed on inputs and parameters
  - title: "Prefect acquires Dagster Labs"
    url: https://www.prefect.io/prefect-acquires-dagster
    note: Announced July 2026, with Dagster to continue
---
A training pipeline is a set of steps with an order: fetch, check, build features, train, evaluate, register. Drawn as boxes with arrows that never loop back, it is a DAG. The program that runs the boxes on time and retries them is the orchestrator.

Teams spend weeks choosing that program. The failures mostly come from the steps.

```predict
q: A pipeline runs daily. It was broken for 10 days. You switch it back on and ask for the missed days. Each step reads "the last 24 hours" using the current time. What do you get?
options: ["Ten correct runs", "Ten runs that all process today's data", "One run covering ten days", "An error from the scheduler"]
answer: 1
why: The current time is the same for all ten runs. A run must be told which day it is for.
```

## Four rules for steps

**Take the period as an input.** The scheduler knows which interval a run is for. Use it. Airflow's own guidance says not to use the current time or "latest" in a task.

```python
# reads and writes exactly one day, however late it runs
def build_features(day: str):
    rows = sql("select * from orders where order_date = :day", day=day)
    write_parquet(features(rows), f"s3://tiffin-ml/features/date={day}/", mode="overwrite")
```

**Overwrite, never append.** A step that can run twice with the same result is called idempotent. Retries then cost time and nothing else.

**Make side effects last and separate.** Registering a model or sending a message happens in its own step, after the gate, with a key that stops a second copy.

**Know what the cache sees.** Kubeflow Pipelines caches by default: same component, same inputs, same parameters, and the old output is reused. If the data changes behind an unchanged input, you train on last week. Pass a snapshot ID or a date, or turn caching off for that step.

## Backfills

A backfill is a run for a past period, to repair a gap or to compute a new feature over history. Ten missed days at 20 minutes each is 200 minutes one at a time. Running all ten at once is 20 minutes and ten times the load on the source database. Set a limit on parallel runs before you press the button.

Airflow 3 does not create missed runs by default when you enable a DAG; `catchup` is off unless you ask. Check which you want.

## Choosing

| Tool | Core idea | Fits |
|---|---|---|
| Airflow | Scheduled DAGs of tasks | Data teams already on it. Version 2 reached end of life in April 2026 |
| Dagster | Declare the data that should exist | Heavy interest in what depends on what |
| Prefect | Plain Python flows | Small teams, work whose shape varies |
| Argo Workflows | A container per step, as Kubernetes resources | Platform teams living in Kubernetes |
| Kubeflow Pipelines | ML pipelines on Kubernetes that record their artifacts | An ML platform on Kubernetes |

Prefect announced in July 2026 that it is acquiring Dagster Labs, and says Dagster stays. Managed pipeline services from your cloud are a sixth answer and a good one if you are committed there.

The rule that saves the most: if the orchestrator you already operate can express the job, use it. Keep the logic in ordinary libraries and containers, so that the orchestrator only says what runs when. Then moving later is a week, not a rewrite.

```size
small: A script run by cron or a scheduled CI job. It takes a date, overwrites its output and exits non-zero on failure.
medium: The orchestrator your company has, one pipeline per model, data checks and a gate as steps, and an alert when no model has been produced for too long.
large: Pipeline templates owned by a platform team, per-team quotas, and backfills that run in a lower priority queue.
```

## Where it still bites

A pipeline that runs twice a year rots. Libraries move, permissions expire, the author leaves. Run it on a schedule even when you do not release the result, or you will debug it on the day you need it.

Long training steps need checkpoints saved to durable storage, and a resume you have tried. A retry that starts from zero after ten hours is a slow way to learn this.

## When to ignore this lesson

One step is not a pipeline. A single query that writes a table of scores needs a scheduler entry and an alert, nothing more.
