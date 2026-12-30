---
title: A timeout is a number you read off a graph, not a round one you like
summary: Set timeouts from latency percentiles, and give a whole request one time budget that every call below it shares.
level: design
minutes: 9
verified: 2026-12-31
terms: [timeout, deadline, deadline propagation, percentile]
models: [numbers-before-opinions, queues-explode]
check:
  - q: You will accept that 1 healthy call in 1,000 is wrongly timed out. Which number do you set the timeout from?
    options: ["The mean latency", "The p99.9 latency of the service you call", "Twice the median latency", "The slowest call ever seen"]
    answer: 1
    why: A timeout at the p99.9 cuts off 0.1% of healthy calls by definition. The mean and median say nothing about how many calls are slower than your limit.
  - q: A request has 800 ms in total. It has spent 650 ms when it reaches a call whose own timeout is 2 seconds. What should happen?
    options: ["Use the 2 seconds, it is that service's limit", "Skip the timeout for this one call", "Call with about 150 ms, or fail now if that cannot be enough", "Retry twice within 2 seconds"]
    answer: 2
    why: After 800 ms nobody is waiting for the answer. Work done later is wasted, and it holds a connection that another request needs.
  - q: A dependency that normally answers in 50 ms starts hanging. You take 200 requests a second, have 400 workers, and the timeout is 30 seconds. What happens?
    options: ["The workers fill in about 2 seconds, and the whole service stalls", "Only requests to that dependency are a little slower", "Nothing for 30 seconds", "The load balancer removes the dependency"]
    answer: 0
    why: Each second 200 more requests park for 30 seconds. After 2 seconds all 400 workers are waiting, including none left for pages that never touch that dependency.
sources:
  - title: "Amazon Builders' Library: Timeouts, retries, and backoff with jitter"
    url: https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
    note: Choosing from percentiles, connection setup, and the pitfalls
  - title: "Google SRE Book: Addressing Cascading Failures"
    url: https://sre.google/sre-book/addressing-cascading-failures/
    note: Deadline propagation, thread exhaustion from long deadlines
  - title: "gRPC: Deadlines"
    url: https://grpc.io/docs/guides/deadlines/
    note: No deadline by default, and propagation
  - title: "PostgreSQL: Client connection defaults"
    url: https://www.postgresql.org/docs/current/runtime-config-client.html
    note: statement_timeout, its default of zero, and why not to set it globally
---
A call with no limit is a promise to wait for ever. Many libraries make that promise for you: gRPC sets no deadline unless you do, and PostgreSQL ships with `statement_timeout` off. You find out which of your calls are like that on the day one of them hangs.

The second mistake is the opposite of the first: a limit somebody typed because 30 is a friendly number.

```predict
q: Your service takes 200 requests a second with 400 workers. One dependency starts hanging and your timeout on it is 30 seconds. How long until no worker is free?
options: ["About 2 seconds", "About 30 seconds", "About 5 minutes", "It never happens, because other requests are unaffected"]
answer: 0
why: 200 arrive each second and none leave, so 400 workers are all parked after 2 seconds. To hold 200 requests a second for 30 seconds you would need 6,000.
```

## Set it from the percentile

Decide how often you will accept cutting off a healthy call, then use the matching latency of the service you are calling. Amazon's example: accept 0.1% false timeouts, so take the p99.9.

If the p99.9 sits close to the median, pad it, or a small slowdown will time out everything at once. Over the public internet, add the worst reasonable network time.

Check what your timer covers. Amazon describes a 20 ms timeout that only fired just after deployments: the timer included a new TLS handshake. Connect before you take traffic, and set the connect limit and the request limit separately:

```bash
curl --connect-timeout 1 --max-time 3 https://pay.internal/charges/8127
```

The database deserves the same care. Set it for the application's role and not for the whole server, so that backups and migrations are not cut off:

```sql
ALTER ROLE tiffin_app SET statement_timeout = '2s';
```

## One budget for the whole request

Timeouts chosen hop by hop add up to nonsense. The browser gives up after 10 seconds, while three services below it are still allowed 30 each.

Set a deadline at the edge: a point in time after which nobody wants the answer. Pass what is left to every call.

| Step | Time spent | Passed down |
| --- | --- | --- |
| Edge accepts the order | 0 ms | 1,000 ms |
| Pricing has answered | 250 ms | 750 ms to payment |
| Payment has taken its time | 700 ms | 50 ms to loyalty points |

With 50 ms left, do not start a call that needs 100. Return, or leave the points for later. A server should also check the deadline when it takes a request off a queue, and drop the ones that have expired. Google's book calls the alternative what it is: working for no credit.

gRPC can carry a deadline down the chain for you, though not every language turns that on by default. Over plain HTTP you carry it yourself, usually as a header holding the milliseconds remaining. Send a duration, not a clock time, so that two machines need not agree on the time.

```size
small: Put a timeout on every outbound call and every database role. Three seconds is a fine start when you have no graphs yet.
medium: Record latency per dependency and set each limit from its own p99.9. Add one deadline at the edge and pass it down the two or three hops you have.
large: Deadlines propagate automatically through the RPC layer, servers refuse expired work, and a review checks that no child limit exceeds its parent.
```

## Where it still bites

A timeout tells you that you stopped waiting. It does not tell you the work did not happen. The charge may have gone through a moment later, which is why a write needs an [idempotency key](/learn/designing-for-failure/idempotency) before anyone retries it.

Cancelling is separate work too. Your client gives up, the query keeps running on the server, and a retry starts a second one beside it. And a percentile measured on a quiet week is wrong on the busiest day, so revisit the numbers after traffic grows.

## When to ignore the percentile

For work that must finish, such as a long report or a backfill, a short limit guarantees failure. Give it its own queue, its own workers and a long limit, and keep it away from the pool that serves people.
