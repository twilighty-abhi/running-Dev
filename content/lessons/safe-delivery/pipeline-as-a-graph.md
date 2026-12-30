---
title: Your pipeline is only as fast as its longest path
summary: Find the critical path, shorten that and nothing else, and keep the merge checks near ten minutes.
level: operate
minutes: 8
verified: 2026-12-31
applies: GitHub Actions
terms: [critical path, fan out, fail fast, concurrency group, sharding]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: Jobs run in parallel. Lint takes 2 minutes, unit tests 6, end-to-end 12. You cut unit tests to 3. How much sooner does the run finish?
    options: ["3 minutes sooner", "About 1 minute sooner", "Not at all", "6 minutes sooner"]
    answer: 2
    why: The run ends when the slowest parallel job ends, which is still the 12 minute one. The saved minutes are real compute, and nobody waits less.
  - q: A 12 minute suite has 2 minutes of setup and 10 of tests. You split it into 5 equal shards. How long is each shard?
    options: ["About 2.4 minutes", "About 4 minutes", "About 10 minutes", "About 12 minutes"]
    answer: 1
    why: Setup is paid by every shard. 2 + 10/5 = 4 minutes. Dividing the whole 12 by 5 forgets that, and it is why more shards stop helping.
  - q: Where should a 20 second format check sit in a pipeline?
    options: ["After the slow tests, so it does not delay them", "At the front, or beside the build", "Only on the main branch", "In the deploy job"]
    answer: 1
    why: A cheap check that often fails should report first. It costs almost nothing and saves someone waiting 15 minutes to hear about a missing comma.
sources:
  - title: "Martin Fowler: Deployment Pipeline"
    url: https://martinfowler.com/bliki/DeploymentPipeline.html
    note: Stages that trade speed for confidence, run in parallel where possible
  - title: "Martin Fowler: Continuous Integration"
    url: https://martinfowler.com/articles/continuousIntegration.html
    note: The fast commit build, a later secondary build, and the ten minute guideline
  - title: "GitHub Docs: Using jobs in a workflow"
    url: https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-jobs
    note: needs, and jobs running in parallel otherwise
  - title: "GitHub Docs: Control workflow concurrency"
    url: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
    note: cancel-in-progress, and queue max for deployments
---
"CI is slow" leads to bigger runners, more runners and a caching project. Some of that helps. Much of it speeds up jobs that nobody was waiting for.

A pipeline is a graph of jobs. People wait for one route through it: the longest. Draw it before you spend anything.

```predict
q: Lint (2 min) runs beside the build (4 min). After the build, unit (6), integration (9) and end-to-end (12) tests run in parallel. You delete the unit tests. How long does the run take now?
options: ["10 minutes", "14 minutes", "16 minutes", "22 minutes"]
answer: 2
why: It took 16 minutes before and it takes 16 now, because the build plus the end-to-end tests is still the longest route. Unit tests were never what you waited for.
```

## Find the critical path

Run the same five jobs one after another and you wait 2 + 4 + 6 + 9 + 12 = 33 minutes. Run them as a graph and you wait 4 + 12 = 16. That route is the critical path, and only shortening it helps.

Now split the end-to-end suite into three shards. Say 2 of its 12 minutes are setup, which every shard repeats. Each shard takes 2 + 10/3, about 5.3 minutes. The path does not fall to 9.3, because integration tests take 9. The new path is 4 + 9 = 13.

The bottleneck moved. Measure again after every change.

## A graph in practice

In GitHub Actions, jobs run in parallel unless `needs` says otherwise.

```yaml github-actions title=".github/workflows/checks.yml"
name: checks
on: [pull_request]
concurrency:
  group: checks-${{ github.ref }}
  cancel-in-progress: true
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7 # pin to a full commit SHA in a real repository
      - run: npm ci && npm run lint
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci && npm run build
  e2e:
    needs: build
    runs-on: ubuntu-latest
    strategy:
      matrix:
        shard: [1, 2, 3]
    steps:
      - uses: actions/checkout@v7
      - run: npm ci && npx playwright test --shard=${{ matrix.shard }}/3
```

The `concurrency` block cancels a run when you push again. Nobody wants results for a commit you have replaced.

Deployments are the opposite case. Cancelling one halfway leaves a fleet in two versions. Give the deploy job its own group and leave `cancel-in-progress` off. By default only one run can wait in a group and a newer one replaces it, which suits "deploy the latest". If every run must happen in turn, set `queue: max`.

## Order by what fails

Put cheap checks that often fail at the front. A rough ranking is how often a check fails divided by how long it takes. A formatter that fails 1 run in 10 and takes 20 seconds goes first. A security scan that fails 1 in 500 and takes 8 minutes does not belong in anyone's way.

Martin Fowler's guideline for the build that gates a commit is about ten minutes. Past that, people start a second task, and the answer arrives when they have forgotten the question. Slower suites can run after the merge, as long as a failure there stops the line.

```size
small: One job that installs, lints, tests and builds is fine. If it takes under five minutes, stop reading about pipelines.
medium: Separate the fast checks from the slow ones, shard the slow suite by recorded test time, and cache dependencies. Look at the path once a month.
large: Test only what a change can affect, using the build graph. Track queue time separately from run time, because a 6 minute job behind a 15 minute queue is a 21 minute job.
```

## Where it still bites

Waiting for a runner does not show in a job's duration. If runs feel slow and the jobs look fast, chart the time from push to first job start.

Sharding by file count gives one unlucky shard all the slow tests. Balance by time from previous runs.

Caches can serve stale results when something the job read is not in the cache key. That is worse than slow, and [the build lesson](/learn/safe-delivery/build-once) covers it.

Parallel jobs cost more minutes in total, since each one repeats checkout and install. You are buying waiting time with compute. Usually a good trade, occasionally a surprising bill.

## When to ignore this lesson

If review takes two days, cutting 16 minutes to 13 changes nothing about when code ships. Fix the longer queue first. And for a repository that merges twice a week, a slow pipeline is an annoyance, not a project.
