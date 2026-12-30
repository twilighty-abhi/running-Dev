---
title: Production should point at a model by digest, not by a name that moves
summary: Record each training run, promote models through a registry, and keep enough to answer an auditor.
level: operate
minutes: 9
verified: 2026-12-31
applies: MLflow 3.x
terms: [experiment tracking, model registry, alias, champion, model card, MLflow, pickle]
models: [what-changed, one-way-door, undo-first]
check:
  - q: Pods load `models:/eta@champion` at start. You move the alias, and later one pod restarts. What can happen?
    options: ["Nothing until the next deploy", "Replicas serve two different models at once", "All pods reload together", "The registry refuses the change"]
    answer: 1
    why: The alias is resolved when each pod starts. Old pods keep the old model and the restarted one gets the new one.
  - q: A tutorial tells you to move a model to the "Production" stage in MLflow. What should you know?
    options: ["Stages are still the recommended way to release", "Stages are deprecated in favour of aliases and tags", "Stages only work on Kubernetes", "Stages were never released"]
    answer: 1
    why: MLflow marked stages deprecated and plans to remove them in a future major release.
  - q: A downloaded model is a Python pickle file. What is the risk of loading it?
    options: ["It may be much less accurate than claimed", "It can run any code on the loading machine", "It cannot be versioned", "It is always too large"]
    answer: 1
    why: Unpickling executes instructions from the file. Treat such a model like an unknown program.
sources:
  - title: "MLflow: Model Registry workflows"
    url: https://mlflow.org/docs/latest/ml/model-registry/workflow/
    note: Aliases and tags, loading a model by alias
  - title: "MLflow issue 10336: deprecating model registry stages"
    url: https://github.com/mlflow/mlflow/issues/10336
    note: Stages deprecated from 2.9, removal planned in a future major release
  - title: "Python documentation: pickle"
    url: https://docs.python.org/3/library/pickle.html
    note: The warning that unpickling untrusted data can execute code
  - title: "Sigstore model-transparency"
    url: https://github.com/sigstore/model-transparency
    note: Signing model files and verifying them
  - title: "Mitchell and others: Model Cards for Model Reporting"
    url: https://arxiv.org/abs/1810.03993
    note: What a model card records
---
Two records do different jobs. **Experiment tracking** is the diary of every training run, including the ones that failed to impress. The **model registry** is the short list of models that may be released, with a version number for each.

Most teams set up the first well and then release from it by hand. The trouble starts when someone asks which model made a decision last May.

```predict
q: Your deployment says "load the newest model called eta". A training job runs at 2 a.m. and registers a bad one. What happens at the next pod restart?
options: ["The pod keeps the old model it already had", "The pod loads the bad model with no review", "The registry blocks it", "Nothing until someone approves"]
answer: 1
why: A moving name turns every training run into a silent release.
```

## What a run must record

Code commit, data snapshot, settings, random seeds, image digest, metrics overall and for the groups you care about, who or what started it, and where the model file went. If a person has to type it, it will be missing when needed. Have the pipeline write it.

## Aliases, then a pinned version

MLflow, the usual open-source choice, gives each registered model numbered versions, and lets you attach aliases such as `champion` for the one in charge and `challenger` for the candidate. Its old stages (`Staging`, `Production`, `Archived`) have been deprecated since 2.9. Many tutorials still teach them.

```python
from mlflow import MlflowClient
client = MlflowClient()
client.set_registered_model_alias("eta", "challenger", 8)   # candidate
client.set_registered_model_alias("eta", "champion", 8)     # promoted, after the gate
```

An alias is a good place to record a decision and a poor thing to resolve in production. Let promotion write the **version and file digest** into your deployment repository, as you would an image digest. Then every replica loads the same bytes, a release is a commit, and rollback is a revert.

```yaml
model:
  name: eta
  version: 8
  sha256: 9f2c41d0b6...   # verified before loading
```

## Promote the model, or the pipeline?

You can copy the tested model file from staging to production, or deploy the training pipeline to production and train there. The first ships exactly what you tested. The second is needed when production data may not leave production, and it means the model you release has not been tested until the gate there runs. Pick one on purpose.

## A model file can be a program

Python's own documentation warns that the pickle format is not safe: a crafted file runs code when loaded. Many model files are pickles. Prefer formats that hold only numbers and structure, such as safetensors or ONNX, load third-party models as you would run third-party code, and sign what you build so that serving can verify it.

## The card

A model card is one page: what the model is for, what it must not be used for, how it was tested and on which groups, and its known limits. Generate the numbers from the pipeline. A person writes the limits, because that is the part no tool knows.

```size
small: A folder per model version with the file, a JSON of commit, data and score, and the version number written in the deploy config.
medium: MLflow with a real database and object storage, both backed up. Promotion by pull request that pins version and digest.
large: Registry permissions per environment, required fields before registration, approval recorded for high-risk models, and signatures checked at load.
```

## Where it still bites

The registry is a production database. Lose it and you have files with no history. Back it up and restore it once. Exportable records also matter when a tracking vendor changes hands or closes.

Thresholds and pre-processing often live outside the model file. If the fraud cut-off is in a config somewhere else, version it with the model, or rollback restores half a system.

## When to ignore this lesson

While you are still asking whether a model helps at all, a notebook and a results table are fine. Start the discipline at the first model that a customer meets.
