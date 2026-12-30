---
title: Decide how many customers one bad request is allowed to take down
summary: Use cells to cap the damage from any one failure, and shuffle sharding to stop one noisy customer from taking others with them.
level: expert
minutes: 10
verified: 2026-12-31
terms: [cell, cell router, shuffle sharding, bulkhead, noisy neighbour, poison request]
models: [blast-radius, count-the-pagers]
check:
  - q: 1,200 customers share 12 workers split into 4 cells of 3. One customer's request crashes every worker it reaches. How many customers are down?
    options: ["1", "100", "300", "1,200"]
    answer: 2
    why: The poison follows its sender into one cell and kills all 3 workers. A quarter of the customers live there.
  - q: With shuffle sharding, what must clients or routers do for a partial overlap to be harmless?
    options: ["Retry on another of their workers", "Cache the last good answer for an hour", "Open more connections to each worker", "Use a much longer request timeout"]
    answer: 0
    why: A customer sharing one worker with the noisy one still has a healthy worker. Without a retry or health-aware routing, those requests simply fail.
  - q: What is the main risk of the cell router?
    options: ["It is hard to deploy", "It is the one piece every cell shares, so it must stay simple", "It doubles latency", "It needs its own database per customer"]
    answer: 1
    why: A fault in the router reaches everyone, which is what cells were meant to prevent.
sources:
  - title: "Amazon Builders' Library: Workload isolation using shuffle sharding"
    url: https://builder.aws.com/content/3F06NpJ8YeoIGP8VHTw4n81pFn8/workload-isolation-using-shuffle-sharding
    note: The method, the overlap arithmetic and the need for client retries
  - title: "AWS Well-Architected: What is a cell-based architecture?"
    url: https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/what-is-a-cell-based-architecture.html
    note: Cells, the router and the control plane
  - title: "AWS Well-Architected: Cell sizing"
    url: https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/cell-sizing.html
    note: The forces on cell size
---
Zones protect you from failing buildings. They do nothing about a customer whose request crashes whatever serves it. That request is retried, lands on the next server, and works its way through the fleet. Spare capacity only gives it more to eat.

The answer is to decide in advance which servers a given customer can ever reach.

```predict
q: 1,200 customers share 12 workers. Each customer is given 2 workers at random, and one customer's request kills both of theirs. Roughly how many customers lose both of their workers?
options: ["About 18", "About 200", "About 360", "All 1,200"]
answer: 0
why: There are 66 possible pairs of 12 workers, so about 1,200 / 66 = 18 customers share that exact pair. Another 364 share one worker and can use the other.
```

## Cells

A cell is a complete copy of the service, with its own servers and data, serving a fixed share of customers. A thin router maps a customer to a cell. You grow by adding cells, not by growing one.

With 12 workers and one poisonous customer:

| Arrangement | Customers down |
| --- | --- |
| One shared pool | 1,200 |
| 3 cells of 4 | 400 |
| 4 cells of 3 | 300 |
| 6 cells of 2 | 200 |

Cells also give you deploy waves: one cell, then a few, then the rest. Their size is a balance: large enough for your biggest customer, small enough that you can test a whole one to breaking.

```scene
caption: A fault in one cell stays there. The router is the one thing all cells share.
nodes:
  r: { k: lb, at: [2, 8], n: Cell router }
  a: { k: server, at: [8, 2], n: Cell 1, sub: 300 customers, s: down }
  b: { k: server, at: [8, 8], n: Cell 2, sub: 300 customers, s: ok }
  c: { k: server, at: [8, 14], n: Cell 3, sub: 300 customers, s: ok }
links: [[r, a, cut], [r, b], [r, c]]
```

## Shuffle sharding

Instead of fixed groups, deal each customer their own small hand of workers. Two customers may share one, seldom all.

| Hand of workers from 12 | Possible hands | Lose every worker | Lose some, keep some |
| --- | --- | --- | --- |
| 2 | 66 | about 18 | about 364 |
| 3 | 220 | about 5 | about 736 |
| 4 | 495 | about 2 | about 1,028 |

A bigger hand shrinks the number who lose everything and grows the number who are touched. It helps only if the touched ones can get past a bad worker: a retry to another of their workers, or routing that knows which are down. It also assumes the poison stops after its sender's own hand.

It costs no extra servers. Amazon's example with 8 workers and 2 each gives 28 pairs, so about 1/28 of customers share both, against 1/4 with four fixed pairs. Route 53 gives each domain 4 of 2,048 virtual name servers, about 730 billion combinations.

Try the sizes in [the cells lab](/labs/cells).

```size
small: Neither. One pool, a per-customer rate limit, and the ability to block one customer quickly.
medium: "Separate the obvious risks: its own workers for batch work and for your largest customer. A queue per class of work."
large: Shuffle sharding for stateless tiers and queues. Cells when you need to cap the damage from deploys and data faults as well, with tooling to move customers.
```

## Where it still bites

Shared things jump the wall: a global database, a config feed, the router. Cells without their own data are only server groups. One customer too big for a cell breaks the model. Cross-customer features, such as a global search, become joins across cells. Every cell is another thing to deploy, watch and keep identical.

## When to ignore this

If losing everyone for twenty minutes once a year costs less than running ten copies of your stack, do not build cells. Choose the customer key early anyway, such as a tenant ID on every row, so the door stays open.
