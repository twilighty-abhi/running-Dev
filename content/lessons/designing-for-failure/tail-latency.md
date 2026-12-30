---
title: If one page calls 100 servers, their worst 1% is your normal
summary: Work out what fan-out does to latency, reduce the causes of slow outliers, and hedge only with a cap.
level: expert
minutes: 9
verified: 2026-12-31
terms: [tail latency, fan-out, hedged request, tied request, p99]
models: [queues-explode, numbers-before-opinions]
check:
  - q: Each backend is slow 1 time in 100. A page needs answers from 100 of them. How often is the page slow?
    options: ["1% of the time", "About 10% of the time", "About 63% of the time", "Always"]
    answer: 2
    why: The chance that all 100 are fast is 0.99 to the power 100, about 37%. So 63% of pages hit at least one slow server.
  - q: You send a second copy of a request only if the first has not answered by the 95th percentile time. Roughly what extra load does that add?
    options: ["About 5%", "About 50%", "About 95%", "About 100%"]
    answer: 0
    why: By definition only about 5% of requests are still waiting at that point, so only they are duplicated.
  - q: The whole backend is slow because it is overloaded. What does hedging do?
    options: ["Fixes it", "Adds load to a system with none to spare", "Has no effect", "Reduces load by cancelling work"]
    answer: 1
    why: Every request now passes the hedge delay, so without a budget the duplicates approach a second copy of everything.
sources:
  - title: "Dean and Barroso: The Tail at Scale (Communications of the ACM, 2013)"
    url: https://www.barroso.org/publications/TheTailAtScale.pdf
    note: Fan-out arithmetic, hedged and tied requests, the BigTable benchmark
  - title: "Google SRE Book: Handling Overload"
    url: https://sre.google/sre-book/handling-overload/
    note: Budgets on repeated requests
---
A service that answers in 10 ms 99 times in 100 sounds excellent. Put it behind a page that needs a hundred such answers and most pages wait for one of the slow ones. Fan-out turns rare into usual.

```predict
q: A server answers slowly (over a second) 1 time in 100. A user request must collect answers from 100 servers in parallel. What share of user requests take over a second?
options: ["1%", "10%", "About 63%", "100%"]
answer: 2
why: 1 - 0.99^100 = 0.634. This is the worked example in Dean and Barroso's paper.
```

## The arithmetic

`P(request is slow) = 1 - (1 - p) ^ n`

| Parallel calls | Each slow 1% | Each slow 0.1% |
| --- | --- | --- |
| 1 | 1% | 0.1% |
| 10 | 10% | 1% |
| 100 | 63% | 10% |

So measure where the user is, and look at the p99 of each dependency in proportion to how often one page calls it. Averages hide all of this. Calls in series add up too: twelve queries one after another have twelve chances to be the slow one.

## Cut the causes first

Slow outliers come from queues, garbage collection, background jobs, shared machines and a few heavy requests. The cheap fixes: call fewer servers per page, batch the sequential queries, keep queues short, and move compaction and reports away from peak or away from the serving machines.

## Then hedge

A hedged request sends a second copy to another replica after a delay and uses whichever answers first, cancelling the other. Waiting until the 95th percentile before sending it limits the extra load to about 5%.

In the paper's benchmark, reading 1,000 keys spread over 100 servers, hedging after 10 ms took the 99.9th percentile from 1,800 ms to 74 ms, for 2% more requests. A **tied request** goes to two servers at once, and each cancels the other's copy when it starts work.

This works when the slowness belongs to the server and not to the request. A request that is slow because it asks for a million rows is just as slow the second time.

```size
small: Nothing to hedge. Fix the slow query and stop calling the same API in a loop.
medium: Graph p99 per dependency and calls per page. Batch and parallelise. Hedge one read path if a replica is already there.
large: Hedging in the RPC layer with a budget of a few percent, cancellation that reaches the server, and load-aware routing to avoid slow replicas.
```

## Work you can give up

Sometimes a slightly incomplete answer now beats a full one late. A search across 100 shards can return after 98 have answered, if the product can live with that. Decide it per page: a list of restaurants can miss one, and a bill cannot miss a line. Record how often you cut off, or a shard that is always late disappears from results without anyone noticing.

## Where it still bites

Hedge only work that is safe to do twice, which in practice means reads, or writes with an [idempotency key](/learn/designing-for-failure/idempotency). Cancellation must free the server, or you pay for both copies in full. And during overload hedging is just a retry with better manners, so cap it with the same kind of [budget](/learn/designing-for-failure/retries-without-self-harm).

A percentile cannot be averaged across servers. Combine histograms, then compute it.

## When to ignore this

With a fan-out of one or two and users who do not notice half a second, tail work is polish. Come back when pages start calling many things.
