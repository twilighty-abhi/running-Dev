---
title: Two green pull requests can still break main
summary: Know when "require up to date" is enough, when a merge queue pays, and what batching costs.
level: expert
minutes: 8
verified: 2026-12-31
applies: GitHub merge queue
terms: [merge queue, speculation, batching, semantic conflict, merge_group]
models: [queues-explode, numbers-before-opinions]
check:
  - q: Pull requests A and B each pass CI. After both merge, main fails. There was no Git conflict. Why?
    options: ["CI is flaky", "Neither was tested together with the other", "Git merged the wrong files", "The runner changed"]
    answer: 1
    why: Each was checked against main without the other. A text merge can succeed while the meaning of the two changes clashes.
  - q: A queue tests batches of 10. Each change independently fails with probability 5%. About how many batches pass first time?
    options: ["95%", "80%", "60%", "5%"]
    answer: 2
    why: 0.95 to the power of 10 is about 0.60. So four batches in ten need splitting and retesting, which eats the saving.
  - q: You require a merge queue, and every queued pull request times out waiting for checks. What is the likely cause?
    options: ["The queue is too long", "CI ignores the merge_group event", "The branch is protected", "Reviews are missing"]
    answer: 1
    why: The queue builds temporary branches and fires merge_group. A workflow that only listens for pull_request never reports on them.
sources:
  - title: "GitHub Docs: Managing a merge queue"
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue
    note: How groups are built, the merge_group trigger, concurrency and group size limits
  - title: "GitHub: An update on GitHub availability"
    url: https://github.blog/news-insights/company-news/an-update-on-github-availability/
    note: The 23 April 2026 merge queue incident with squash merges
---
"It passed on my branch" means it passed against main as it was when the run started. Other people have merged since.

With a few merges a day the gap rarely matters. With dozens an hour, main breaks regularly although every pull request was green.

```predict
q: A renames `price()` to `total()` and updates every caller. B, started earlier, adds a new call to `price()`. Both pass. What happens at merge?
options: ["Git reports a conflict", "Both merge cleanly and main fails to build", "CI blocks the second one", "B is renamed automatically"]
answer: 1
why: The edits touch different lines, so Git is content. CI ran each change without the other. Only a test of the combination finds it.
```

## Three ways to close the gap

**Do nothing, and fix fast.** Run checks on main after each merge and revert when red. Cheap, and fine while breakage is rare.

**Require branches to be up to date.** Every pull request must include current main before merging. Correct, but each merge makes the others stale, so they queue by hand. With a 10 minute CI run that is at most about six merges an hour, and only if people hover.

**Use a merge queue.** The queue does the updating. It tests main plus everything ahead in line plus your change, and merges only if that passes.

## What the queue does

GitHub's queue creates temporary branches holding the target branch, the pull requests ahead and yours. It runs the required checks on them. If yours fails or conflicts, it is removed and the ones behind are rebuilt without it.

Testing several positions in the queue at once is called **speculation**: assume the changes ahead will pass, and be ready before they do. When the assumption is wrong, work is thrown away. You can cap concurrent builds between 1 and 100, and set how many pull requests merge together.

Your workflow must also run for the queue:

```yaml github-actions title=".github/workflows/test.yml"
name: test
on:
  pull_request:
  merge_group:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7 # pin to a full commit SHA in a real repository
      - run: npm ci && npm test
```

## Batching and its arithmetic

Testing ten changes in one run costs a tenth as much, while they pass. If each change independently fails with probability `p`, a batch of `n` passes with probability `(1 - p) ^ n`.

| Fail rate | Batch of 5 | Batch of 10 |
| --- | --- | --- |
| 1% | 95% | 90% |
| 5% | 77% | 60% |
| 10% | 59% | 35% |

A failed batch must be split to find the culprit. Flaky tests count as failures here too, so [fix those first](/learn/safe-delivery/flaky-tests). A queue turns a flaky suite into a traffic jam.

```size
small: No queue. Run CI on main after merging, and revert when it goes red.
medium: Require up-to-date branches, or turn on the queue if people are complaining about updating by hand. Keep the check suite short first.
large: A queue with speculation and careful batching. In a large monorepo, give independent parts their own queues so that a slow one does not hold the rest.
```

## Where it still bites

Every queued change waits for a full run, so queue time is roughly your CI time plus restarts. Jumping the queue rebuilds everything behind it. Use it for real emergencies.

The queue is production infrastructure and can be wrong. On 23 April 2026, GitHub's merge queue created incorrect merge commits for squash merges when a group held more than one pull request, so later merges silently reverted earlier work. GitHub counted 658 repositories and 2,092 pull requests affected. Run checks on main after merging as well, so that what landed gets tested, not only what was proposed.

A queue also proves nothing about production. It proves the combination passes your tests.

## When to ignore this lesson

If main breaks once a month, a queue costs more in waiting than it saves. Count red-main events and hours lost for a few weeks, then decide. Most small teams should not have one.
