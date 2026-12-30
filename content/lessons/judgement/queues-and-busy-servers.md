---
title: A server at 90% busy is not 10% from trouble
summary: Predict how waiting grows with load, size pools with Little's law, and see why adding machines can stop helping.
level: expert
minutes: 10
verified: 2026-12-31
terms: [utilisation, queueing, Little's law, concurrency, Universal Scalability Law, goodput, contention]
models: [queues-explode, find-the-constraint, trigger-or-loop]
check:
  - q: In the simplest queue model, a task needs 10 ms of work and the server is 90% busy. What is the average response time?
    options: ["About 11 ms", "About 19 ms", "About 100 ms", "About 900 ms"]
    answer: 2
    why: Response time is service time divided by one minus utilisation, so 10 / 0.1 is 100 ms. Ninety of those are spent waiting.
  - q: An app holds a pool of 20 database connections. Each query takes 50 ms. What rate can it sustain at most?
    options: ["20 a second", "400 a second", "1,000 a second", "4,000 a second"]
    answer: 1
    why: Each connection serves 20 queries a second, and there are 20 of them. Little's law says the same, since 400 x 0.05 is 20 in flight.
  - q: Adding nodes to a cluster makes total throughput fall. Which explanation fits?
    options: ["Amdahl's law alone", "Agreement costs grow per pair", "The load balancer is round robin", "Utilisation is too low"]
    answer: 1
    why: A serial fraction only caps the speed-up. A cost that grows with the number of pairs can push throughput down, which the Universal Scalability Law models.
sources:
  - title: "Marc Brooker: Telling Stories About Little's Law"
    url: https://brooker.co.za/blog/2018/06/20/littles-law.html
    note: The law, its conditions, and how latency and arrival rate feed each other
  - title: "Neil Gunther: A General Theory of Computational Scalability Based on Rational Functions"
    url: https://arxiv.org/abs/0808.1431
    note: The Universal Scalability Law and why throughput can fall
  - title: "Amazon Builders' Library: Using load shedding to avoid overload"
    url: https://builder.aws.com/content/3Eun1EEyX6p2e3VYNyRLSJzLuMV/using-load-shedding-to-avoid-overload
    note: Goodput, and turning work away to keep serving the rest
  - title: "Google SRE Book: Addressing Cascading Failures"
    url: https://sre.google/sre-book/addressing-cascading-failures/
    note: Queue limits, overload testing and failing early
---
The graph says 90% and it looks like there is room. There is not. Waiting does not grow evenly with load. It stays low for a long time and then climbs almost straight up.

```predict
q: A server takes 10 ms of work per request. At 50% busy, requests take about 20 ms. Traffic rises until it is 95% busy. What happens to the response time?
options: ["About 38 ms", "About 50 ms", "About 200 ms", "It stays at 20 ms until 100%"]
answer: 2
why: In the simplest queue model, response time is service time / (1 - utilisation). 10 / 0.05 is 200 ms, ten times the figure at half load.
```

## The curve

With one server and random arrivals, `response time = service time / (1 - utilisation)`.

| Busy | Response, for 10 ms of work |
|---|---|
| 50% | 20 ms |
| 70% | 33 ms |
| 80% | 50 ms |
| 90% | 100 ms |
| 95% | 200 ms |

Real systems have many workers and uneven work, so the numbers differ. The shape does not. This is why a plan should aim at 60 to 70% at peak, as a rule of thumb, and why the last few percent are not spare.

## Little's law

`in progress = arrival rate x time in system`

At 500 requests a second and 200 ms, 100 are in progress. If a slow dependency takes that to 2 seconds, you need 1,000 workers, sockets or connections for the same traffic. You run out of the smallest of them first, usually a connection pool.

Then it feeds itself. Requests wait, clients give up and retry, arrivals rise, and waiting rises with them. Brooker points out that the textbook law assumes rate and time are independent, and in real systems they are not.

So limit the queue. A request that has waited longer than its caller will wait is pure waste. Refuse early and cheaply, and the requests you do accept still finish. Amazon calls the useful part of throughput goodput, and load shedding protects it.

## Why more machines stop helping

Neil Gunther's Universal Scalability Law has two brakes:

`speed-up = N / (1 + α(N - 1) + βN(N - 1))`

α is contention: taking turns for a shared thing, such as a lock. β is coherency: keeping the nodes agreeing, which grows with each pair. With β at zero this is Amdahl's law, and the curve flattens. With β above zero it peaks and falls.

Take α = 0.05 and β = 0.001, chosen only to show the shape. Eight nodes give 5.7 times the throughput of one, 32 give 9.0, and 64 give 7.8. Doubling from 32 to 64 makes it slower.

```size
small: You are almost certainly idle. Set timeouts anyway, so that one slow dependency cannot hold every worker.
medium: Know your pool sizes and check Little's law against peak. Alert on how long work waits, not only on CPU.
large: Bound every queue, shed low-priority work first, and load test past the breaking point to see how it fails and whether it recovers.
```

## Where it bites

Average utilisation hides bursts. A CPU at 50% over a minute can be at 100% for long stretches of it, with a queue to match.

The formula is a model, not a forecast. Use it to know that the cliff exists, and a load test to find where yours is.

## When to ignore this lesson

Work that nobody waits for can run close to full. A nightly batch job at 95% is good use of a machine, as long as it still finishes before morning.
