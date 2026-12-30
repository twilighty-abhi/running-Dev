---
title: A test that fails at random makes every red build negotiable
summary: Detect flaky tests, quarantine them with a deadline, and know what a retry hides.
level: diagnose
minutes: 8
verified: 2026-12-31
terms: [flaky test, quarantine, retry, nondeterminism]
models: [numbers-before-opinions, make-it-visible]
check:
  - q: You have 500 tests. Each fails at random 1 time in 500. Roughly how often is a run of healthy code green?
    options: ["About 99%", "About 90%", "About 37%", "About 5%"]
    answer: 2
    why: (1 - 0.002) to the power of 500 is about 0.37. A rate that sounds tiny per test adds up across a suite, and most red builds are then noise.
  - q: A real race makes a test fail 30% of the time. CI retries twice before reporting red. How often does the bug get through?
    options: ["About 3%", "About 30%", "About 70%", "About 97%"]
    answer: 3
    why: It is reported only if all three attempts fail, which is 0.3 x 0.3 x 0.3, under 3%. The retry policy passes the bug 97 times in 100.
  - q: What keeps a quarantine from becoming a graveyard?
    options: ["A dashboard of quarantined tests", "A limit or deadline with a named owner", "Running them more often", "Retrying them more times"]
    answer: 1
    why: Quarantine removes the pain that would have got the test fixed. Something else has to supply the pressure, and a cap or a date does.
sources:
  - title: "Google Testing Blog: Flaky Tests at Google and How We Mitigate Them"
    url: https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html
    note: Google's rates in 2016, its quarantine tooling and the risk of hiding real bugs
  - title: "Martin Fowler: Eradicating Non-Determinism in Tests"
    url: https://martinfowler.com/articles/nonDeterminism.html
    note: Quarantine with limits, and the usual causes of non-determinism
---
A flaky test passes and fails on the same code. It is worse than a missing test, because a missing test does not teach anyone to ignore the colour red.

The fix is a policy, not a heroic afternoon: find them by data, take them out of the gate, give each one an owner and a date.

```predict
q: A suite has 1,000 tests and each one fails at random just 1 time in 1,000. How often does a run of perfectly good code pass?
options: ["About 99.9% of the time", "About 90% of the time", "About 37% of the time", "About 10% of the time"]
answer: 2
why: Every test has to pass, so the chance is 0.999 multiplied by itself 1,000 times, about 0.37. Nearly two good changes in three get a red build.
```

## The arithmetic of trust

With `n` tests that each fail at random with probability `f`, a healthy run is green with probability `(1 - f) ^ n`.

| Tests | Flake rate each | Green runs |
| --- | --- | --- |
| 100 | 0.1% | 90% |
| 1,000 | 0.1% | 37% |
| 1,000 | 0.01% | 90% |

A bigger suite needs a much better rate per test to feel the same. Google wrote in 2016 that about 1.5% of its test runs gave a flaky result, about 16% of its tests showed some flakiness, and about 84% of changes from passing to failing involved a flaky test.

## Detect with data, not memory

A flake is a test that gave two answers for one commit. Your CI already has that data if you keep results per test and per commit. Rank tests by how often they disagreed with themselves this month, and start at the top.

For a suspect, run it many times. One green rerun means little: a test that fails 1 time in 100 will pass 100 runs in a row about 37% of the time.

## Quarantine, with a clock

Quarantine means the test still runs and records, and no longer blocks anyone. Then:

1. Open a ticket with one owner.
2. Set a limit. Fowler suggests either a cap on how many tests may be there, or a maximum stay such as a week.
3. At the deadline, fix it or delete it. Deleting is a real choice: ask what would catch the bug without it.

Be careful with what you are muting. Google noted that quarantine could easily hide a real race condition. Flaky tests are often flaky because the product is.

## The usual causes

Look for these before blaming the runner: tests that share data and depend on order, fixed `sleep` calls waiting for something asynchronous, real remote services, real clocks and time zones, and leaked connections or processes. Replace sleeps with waiting for the condition, with a timeout. Give each test its own data. Freeze time.

## What a retry hides

Retrying a failed test is tolerable when every retry is recorded and counted against the test. Silent retries are how a race reaches production.

Suppose a bug makes a test fail 30% of the time. With one attempt, CI catches it 30% of the time. Allow three attempts and report red only if all fail, and it is caught under 3% of the time.

```size
small: Fix the flaky test the day you meet it, or delete it. You have few enough to do that.
medium: Record results per test, quarantine with a one week limit, and review the list at the same time each week.
large: Automate detection and quarantine, assign by code ownership, and alert when a test's flake rate changes, because that often points at a product change.
```

## Where it still bites

The first pass of this work is satisfying and then new flakes keep arriving. Google reported that it was removing them about as fast as they were added. Plan for upkeep, not for victory.

Retrying the whole job instead of the failed test hides which test flaked, so the data you need never gets written.

Quarantined payment tests are untested payments. Check what coverage left the gate, and for critical paths fix first and quarantine second.

## When to ignore this lesson

With 40 tests and one flake a quarter, you need no tooling and no policy. Read the failure, fix it, move on. The machinery pays for itself when people have started saying "just rerun it" without opening the log.

The live version of this choice, with a fix waiting behind a red build, is [a decision you can practise](/incidents/the-flaky-gate).
