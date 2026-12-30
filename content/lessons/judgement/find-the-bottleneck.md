---
title: Measure first, because the slow part is rarely where you think
summary: Find the one thing that limits the system, try the cheapest fix, and stop at a stated goal.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: PostgreSQL 18
terms: [bottleneck, constraint, profiling, premature optimisation, Theory of Constraints, p95]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: A request takes 900 ms, of which 850 ms is one database query. The team proposes a faster web framework. What is the most it could save?
    options: ["Almost all of it", "No more than 50 ms", "Half of it", "850 ms"]
    answer: 1
    why: Everything outside the query is 50 ms. A framework change can at best remove that part.
  - q: One query takes 2 ms and runs 5 million times a day. Another takes 4 seconds and runs 20 times a day. Which uses more database time?
    options: ["The 4 second query", "The 2 ms query", "They are equal", "It cannot be known"]
    answer: 1
    why: 5 million x 2 ms is 10,000 seconds. 20 x 4 seconds is 80 seconds. Total time ranks queries better than the duration of one call.
  - q: What did Knuth say about the small part of a program that matters?
    options: ["Never optimise it", "Optimise it, after measurement has identified it", "Optimise it from the first line written", "Leave it to the compiler"]
    answer: 1
    why: The warning was against spending effort on noncritical code. In the same passage he says not to pass up the critical few percent, once identified.
sources:
  - title: "Donald Knuth: Structured Programming with go to Statements (1974)"
    url: https://pic.plover.com/knuth-GOTO.pdf
    note: The premature optimisation passage in context
  - title: "Theory of Constraints Institute: Five Focusing Steps"
    url: https://www.tocinstitute.org/five-focusing-steps.html
    note: Identify the constraint, use it fully, and only then add to it
  - title: "PostgreSQL 18 documentation: pg_stat_statements"
    url: https://www.postgresql.org/docs/18/pgstatstatements.html
    note: Finding where database time goes
  - title: "PostgreSQL 18 documentation: Using EXPLAIN"
    url: https://www.postgresql.org/docs/18/using-explain.html
    note: Reading a query plan
  - title: "McSherry, Isard and Murray: Scalability! But at what COST? (HotOS 2015)"
    url: https://www.usenix.org/system/files/conference/hotos15/hotos15-paper-mcsherry.pdf
    note: The PageRank times on 128 cores and on one thread
---
Most people quote half of Knuth. In 1974 he wrote that programmers waste enormous time on the speed of noncritical code, and that we should forget small efficiencies "about 97% of the time: premature optimization is the root of all evil". The next sentence says we should not pass up our opportunities in the critical 3%.

He also said which 3%: the code you have identified by measuring. He was not excusing a missing index.

```predict
q: A checkout page is slow. The team's guesses are the framework, the language and the server size. What is most often worth checking first?
options: ["The garbage collector", "What the page waits for", "The CSS", "The load balancer's algorithm"]
answer: 1
why: A web request usually spends most of its time waiting. Timing the waits takes minutes and rules the guesses in or out.
```

## A goal, then a measurement

"Make it faster" never finishes. "Checkout under 500 ms at p95, at 100 requests a second" does. p95 is the time that 95 requests in 100 beat.

Then find the constraint: the one thing that limits the whole. Improving anything else changes nothing you can measure. In a database, start here:

```sql
SELECT calls,
       round(total_exec_time) AS total_ms,
       round(mean_exec_time::numeric, 1) AS mean_ms,
       left(query, 60) AS query
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 5;
```

The extension must be listed in `shared_preload_libraries`, which needs a restart, then created with `CREATE EXTENSION`. Turn it on before you need it.

Take the top query to `EXPLAIN (ANALYZE, BUFFERS)`. A sequential scan that discards most of the rows it reads is the usual find. `ANALYZE` really runs the statement, so wrap writes in a transaction and roll it back.

## Cheapest fix first

1. Do not do the work. Remove the call, the column, the duplicate query.
2. Do it once. Index it, batch it, cache it.
3. Do it later, in a job.
4. Buy a bigger machine.
5. Split it across machines.

Goldratt's Theory of Constraints has the same order in other words: find the constraint, get everything out of it that you can, arrange the rest around it, and only then add capacity. Then look again, because the constraint has moved.

Distribution comes last for a reason. A 2015 paper by McSherry, Isard and Murray compared graph systems on 128 cores with one well-written thread on a laptop. For 20 rounds of PageRank on a Twitter graph, the thread took 275 to 300 seconds. Of four systems on 128 cores, three took between 419 and 857 seconds.

```size
small: Time the slowest page by hand, look at its queries, add the index. An hour.
medium: Keep query statistics on and latency percentiles per endpoint. Look monthly, and before any argument about hardware.
large: Add tracing and continuous profiling. Set a latency budget for each dependency, so that the team that spends it is visible.
```

## Where it goes wrong

A profile of a quiet system shows the wrong constraint. Locks, pool limits and queueing appear only under load, so [load test](/learn/observability/load-tests-and-capacity) with realistic data.

Averages hide the pain. If one user in twenty waits eight seconds, the mean can still look fine.

## When not to optimise

Stop at the goal. Do not tune a feature that may be removed next quarter, or spend two weeks to save a sum that takes four years to repay them. An engineer's time is on the bill as well.
