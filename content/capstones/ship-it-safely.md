---
title: Ship it safely
summary: Build a pipeline that catches a bad release by itself and puts the old version back.
time: A weekend
order: 2
---
Take any small web service, yours or a sample one, and give it the release path you would trust with your own money. Then try to get a bad version past it.

Run it on your laptop with kind or on the smallest server you can rent. The tools are up to you. The behaviour is not.

## What to build

- One build for each change. The same image, identified by its digest, moves through every stage.
- Tests that finish in under ten minutes and block the merge.
- A release that reaches a part of the traffic first, waits, and compares.
- An automatic way back when the new version is worse.
- Config and flags on the same path as code.

## Then attack it

Try to ship each of these, and write down where it was caught and how many requests failed:

1. A version that crashes at startup.
2. A version that fails one request in twenty.
3. A version that is three times slower and never fails.
4. A config file with a typing mistake.
5. A version that works, and writes data the old version cannot read.

```rubric
must:
  - The image that ran in the first stage has the same digest as the one everywhere else.
  - The crash never received a customer's request.
  - The one-in-twenty bug was rolled back without a person, and you know how many requests it cost.
  - The slow version was caught, because you compare latency and not only errors.
  - The config mistake was stopped by the same path as the code, or before it.
  - For the data change, you can explain why rollback was unsafe and what order would have made it safe.
  - Someone else could follow your notes and release a change.
```

```reveal
Most first attempts catch the first and second, and miss the third and the fifth.

The slow version gets through when the check looks only at error rate. Compare the 95th or 99th percentile of the new version with fresh copies of the old one, over the same minutes.

The data change cannot be fixed by a better pipeline. It needs two releases: first a version that can read both formats, everywhere, then one that writes the new format. See [the way back](/learn/safe-delivery/way-back).

If your canary took 1% of a tiny amount of traffic, it probably never saw the one-in-twenty bug either. Work out how long it would have needed with [the canary drill](/drills/canary-time).

A good result fits in a table: five attacks, where each was caught, how many requests failed, how long until the old version was back.
```
