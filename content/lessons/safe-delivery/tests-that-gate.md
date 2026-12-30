---
title: A gate should hold only tests that are fast and believed
summary: Sort tests into those that block a merge, those that block a release and those that only report.
level: design
minutes: 9
verified: 2026-12-31
terms: [test size, contract test, can-i-deploy, test selection, pact]
models: [smallest-version, make-it-visible]
check:
  - q: An end-to-end test takes 8 minutes, fails about 1 run in 20 for unknown reasons and has caught one bug this year. Where does it belong?
    options: ["Blocking every merge", "Running after merge, reporting to an owner", "Deleted today", "Blocking merges, with three automatic retries"]
    answer: 1
    why: A gate that fails at random teaches people to rerun without reading. It still finds things, so keep it running where a failure starts a look and does not stop everyone.
  - q: Two services deploy separately. What does a contract test tell you that the unit tests of each do not?
    options: ["That the business rules are right", "That the provider still answers the way this consumer expects", "That latency is within target", "That the database migration is safe"]
    answer: 1
    why: A contract test checks the shape of the conversation between them. It says nothing about speed or whether the answer is the correct price.
  - q: You run only the tests a model predicts are affected by each change. What else do you need?
    options: ["A larger runner", "A regular full run that catches what selection skipped", "A second model", "A manual approval on every merge"]
    answer: 1
    why: Selection trades a small miss rate for speed. Without a full run you never learn what the misses were.
sources:
  - title: "Google Testing Blog: Test Sizes"
    url: https://testing.googleblog.com/2010/12/test-sizes.html
    note: Small, medium and large tests, what each may touch and its time limit
  - title: "Pact Docs: can-i-deploy"
    url: https://docs.pact.io/pact_broker/can_i_deploy
    note: The matrix of verified versions, record-deployment and can-i-deploy
  - title: "Machalica et al.: Predictive Test Selection"
    url: https://arxiv.org/abs/1810.05286
    note: Facebook's figures for selecting tests with a learned model
  - title: "Martin Fowler: Continuous Integration"
    url: https://martinfowler.com/articles/continuousIntegration.html
    note: A fast commit build backed by slower later stages
---
Most merge gates grow by accident. Each incident adds a test, nothing is ever removed, and a year later the gate takes 40 minutes and fails for reasons nobody reads.

A gate is a promise: if this is red, your change is wrong. Keep only tests that can keep that promise, quickly. Move the rest to a place where they can still tell you something.

```predict
q: A suite has blocked merges for six months. Every failure in that time was fixed by rerunning it. What has the gate caught?
options: ["Nothing you can show, while charging every merge", "Many bugs, which the reruns then fixed", "Only the serious bugs", "Exactly the flaky ones, which is useful"]
answer: 0
why: A failure that goes away on rerun told you nothing about the change. The suite may still have value, but as a gate it has only cost time and taught people to ignore red.
```

## Size says what a test may touch

"Unit" and "integration" mean different things to different people. Google named tests by what they are allowed to do, which a machine can enforce.

| Size | Network | Database | Time limit |
| --- | --- | --- | --- |
| Small | None | No | 60 s |
| Medium | Localhost only | Yes | 300 s |
| Large | Yes | Yes | 900 s or more |

The limits matter because they predict trouble. A test that cannot reach the network cannot fail because a third party is down. Write most tests small, keep medium ones for the seams such as real SQL against a real Postgres, and keep large ones few.

## Three places a test can stand

**Blocks the merge.** Small and medium tests, lint, type checks and contract checks. Keep the whole set near ten minutes.

**Blocks the release.** After merge, deploy to a test environment or one production server and run a few journeys that earn money: sign in, place an order, pay. A failure stops promotion.

**Reports only.** Long load tests, browser matrices, new tests on probation. A named person reads them. A report nobody reads is a job you can delete.

A test moves up a level by being fast and quiet. It moves down the day it starts failing at random.

## Contracts between services

Two services that deploy separately can each pass every test and still disagree about a field name. Running both in one shared environment finds this late, and only for the versions that happened to be there.

With Pact, the consumer records what it expects, the provider checks itself against that record, and a broker keeps the table of which versions agreed. Before a deploy you ask it:

```bash
pact-broker can-i-deploy --pacticipant orders --version "$GIT_SHA" --to-environment production
```

Exit code 0 means this version has been verified against what is running there. After deploying, record it, or the next answer is wrong:

```bash
pact-broker record-deployment --pacticipant orders --version "$GIT_SHA" --environment production
```

## Running fewer tests

When the suite is too big to run on each change, run the part the change can affect. Build tools can work that out from dependencies. A model can also learn it from history: Facebook reported that one halved the infrastructure cost of testing changes while still reporting over 95% of individual test failures and over 99.9% of faulty changes.

Read those figures as a trade. Something is missed, so run everything on a schedule and watch what that run finds.

```size
small: Unit tests and one end-to-end path through the thing that makes money. No coverage target, no contract broker.
medium: Real database tests in the merge gate, a few journeys after deploy, contract tests where two teams meet.
large: Enforce test sizes, select tests from the build graph, and give every gate an owner and a time budget that someone defends.
```

## Where it still bites

A mock only repeats what you believed when you wrote it. Mocked tests stay green while the real dependency changes, which is why some tests must call the real thing.

Coverage says which lines ran, not whether anything checked the result. A required percentage mostly produces tests with no assertions.

No test suite covers data you have not seen. That is what a [canary](/learn/safe-delivery/canary-size) and a [way back](/learn/safe-delivery/way-back) are for.

## When to ignore this lesson

If you are alone and the whole suite runs in two minutes, put all of it in the gate and get on with your day. Sorting tests into levels pays off when waiting hurts or when more than one team is blocked by the same red build.
