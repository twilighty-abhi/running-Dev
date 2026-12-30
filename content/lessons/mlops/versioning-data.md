---
title: Time travel is not an archive, so tag the data before you train
summary: Pick a way to pin training data, keep it from being cleaned away, and trace what a bad batch touched.
level: operate
minutes: 9
verified: 2026-12-31
applies: DVC 3.x, Apache Iceberg (documentation current at the end of 2026)
terms: [data versioning, DVC, lakeFS, Iceberg, lineage, snapshot]
models: [one-way-door, what-changed]
check:
  - q: Your model trained on a table eight months ago. You saved the snapshot ID. The table expires snapshots after a few days. What can you rebuild?
    options: ["Everything, because you have the ID", "Nothing from that data, unless the snapshot was tagged or copied", "Everything, because table formats never delete", "Only the schema"]
    answer: 1
    why: An ID points at a snapshot. Once it is expired and its files are removed, the ID points at nothing.
  - q: A supplier tells you their file of 3 March was wrong. Which question can lineage answer?
    options: ["Why the supplier's file was wrong", "Which datasets and models were built from that file", "Whether the model is accurate today", "How long retraining will take"]
    answer: 1
    why: Lineage records what was made from what, so you can follow a bad input forwards to everything it reached.
  - q: Two data scientists, a few gigabytes of files, everything else already in Git. Which is the least you need?
    options: ["A feature store", "DVC with an object storage remote", "A lakehouse with a catalogue", "Daily copies on a laptop"]
    answer: 1
    why: DVC keeps small pointer files in Git and the data in object storage. It adds no service to run.
sources:
  - title: "DVC: Get started with data versioning"
    url: https://dvc.org/doc/start/data-management/data-versioning
    note: dvc add, pointer files in Git, and pushing data to remote storage
  - title: "lakeFS: A Celebration of Shared Vision, lakeFS and DVC"
    url: https://lakefs.io/blog/celebration-shared-vision-lakefs-dvc/
    note: lakeFS acquired DVC in November 2025, and where each tool fits
  - title: "Apache Iceberg: Maintenance"
    url: https://iceberg.apache.org/docs/latest/maintenance/
    note: Expired snapshots can no longer be time-travelled to, and their data files are deleted
  - title: "Apache Iceberg: Branching and tagging"
    url: https://iceberg.apache.org/docs/latest/branching/
    note: Tags keep chosen snapshots, with their own retention, for audit
  - title: "OpenLineage: About"
    url: https://openlineage.io/docs/
    note: An open standard for lineage events about datasets, jobs and runs
---
To rebuild or explain a model you need the data it learned from, exactly as it was. Modern table formats seem to give you this for free, because they keep old versions. Then a cleanup job does its work and the version you needed is gone.

```predict
q: A 50 GB training table is copied in full every day and kept for a year. How much storage is that?
options: ["About 50 GB", "About 1.5 TB", "About 18 TB", "About 200 TB"]
answer: 2
why: 50 GB x 365 is 18 TB. This is why tools store only what changed, and why someone switches on cleanup.
```

## Three ways to pin data

**Pointer files in Git.** DVC hashes a file or folder, writes a small `.dvc` file that you commit, and puts the data in object storage. It suits datasets that are files.

```bash
dvc add data/orders-2026-12.parquet
git add data/orders-2026-12.parquet.dvc data/.gitignore
git commit -m "Training data for eta model, December"
dvc push
```

**Branches over object storage.** lakeFS gives a whole data lake Git-like commits and branches. It is a service you run. It suits many teams and very large data. lakeFS acquired the DVC project in November 2025 and says it will keep both.

**Table format snapshots.** Apache Iceberg and Delta Lake record each write as a new version of a table, and you can query an old one. If your data already lives in such tables, this is the cheapest option, with one condition.

## The expiry trap

Snapshots pile up, so you expire them. The Iceberg documentation recommends it: expired snapshots can no longer be queried, and data files that nothing else needs are deleted.

A retention of a few days is sensible for a busy table and fatal for a model you must explain next year. Tag the snapshot **before** training, and give the tag the lifetime the model needs.

```sql
ALTER TABLE prod.ml.orders
  CREATE TAG `eta-model-2026-12` AS OF VERSION 8231 RETAIN 400 DAYS;

SELECT * FROM prod.ml.orders VERSION AS OF 'eta-model-2026-12';
```

Write the tag or commit ID into the training run's record. Do the same check for any tool with a garbage collector, `dvc gc` included: know what it treats as still in use.

## Lineage: what did this touch?

Lineage is the record of what was made from what. Under pressure you ask it two questions.

- Backwards: what produced this prediction? Model version, training run, code commit, image, data snapshot.
- Forwards: what did this bad batch reach? Datasets, features, models, decisions.

You do not need a lineage platform to start. Put the model version in every prediction log, and have every model version point to a run that lists its inputs. That chain answers most questions. OpenLineage is an open standard for emitting these events from pipelines when a spreadsheet of runs stops being enough.

```size
small: Save each training file under a dated name in object storage with versioning on, and write the name in the commit. Ten minutes of work.
medium: DVC or table tags, recorded by the pipeline and not by hand. A retention rule that matches how long each model may be questioned.
large: A lakehouse or lakeFS with a catalogue, lineage events from every pipeline, and retention set per risk tier rather than per table.
```

## Where it still bites

Keeping data for audit collides with deleting data on request. A customer who asks to be erased is also in last year's training snapshot. Decide with whoever handles privacy: keep identifiers out of training data, or be able to rewrite old snapshots, and write down which.

And a pinned table is only half the answer if the query over it reads "the last 30 days". Pin the dates too.

## When to ignore this lesson

For a model that ranks dishes and can be replaced by last week's version, nobody will ask you to rebuild it from two years ago. Keep a month and move on. The effort belongs on models that decide things about people or money, which [governance](/learn/mlops/governance) sorts out.
