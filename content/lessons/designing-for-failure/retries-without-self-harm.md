---
title: Retry in one place, and give that place a budget
summary: Choose which layer retries, how long it waits, and the limit that stops retries from becoming the outage.
level: design
minutes: 10
verified: 2026-12-31
terms: [retry, backoff, jitter, retry budget, retry storm, amplification]
models: [trigger-or-loop, numbers-before-opinions]
check:
  - q: A browser, a gateway and a service each make up to three attempts. The database starts refusing everything. How many queries can one click become?
    options: ["3", "9", "27", "81"]
    answer: 2
    why: Attempts multiply through the layers, 3 x 3 x 3. They add only when the retries happen at the same layer.
  - q: A client keeps retries under 10% of its requests. The dependency goes fully down. Roughly how much load does the client send?
    options: ["About 1.1 times normal", "About 3 times normal", "Zero", "About 10 times normal"]
    answer: 0
    why: Only one retry is allowed for every ten requests, however many fail. With a plain three-attempt rule it would send about three times normal.
  - q: You add exponential backoff and no jitter. A two-second blip fails thousands of calls at the same moment. What happens next?
    options: ["The retries spread out on their own", "The retries arrive together in waves", "No retries happen", "Backoff reduces the total number of retries to one"]
    answer: 1
    why: Every client computes the same wait from the same starting instant. Backoff changes when the wave comes back, and jitter is what flattens it.
sources:
  - title: "Amazon Builders' Library: Timeouts, retries, and backoff with jitter"
    url: https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
    note: Five layers giving 243 times the load, one retry point, token buckets, jitter
  - title: "Google SRE Book: Handling Overload"
    url: https://sre.google/sre-book/handling-overload/
    note: Three attempts per request and the 10% per-client retry budget
  - title: "AWS Architecture Blog: Exponential Backoff and Jitter"
    url: https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
    note: Full jitter and how it compares with other choices
  - title: "gRPC: Retry"
    url: https://grpc.io/docs/guides/retry/
    note: Retry policy and retry throttling built into a client
---
A retry is a request for the server to spend more on you than on someone else. When failures are rare, that is a fine trade: a dropped packet vanishes and nobody notices. When the server is failing because it is full, every retry makes it fuller.

Most retry logic is written for the first case and runs during the second.

```predict
q: A request passes through five layers. Each makes up to three attempts. The database at the bottom starts failing under load. How much more load can it receive?
options: ["5 times", "15 times", "81 times", "243 times"]
answer: 3
why: Three tries at each of five layers is 3 x 3 x 3 x 3 x 3 = 243. This is the example Amazon gives for why its services try to retry at one point only.
```

## Pick one layer

Choose the single place that retries, and make everything below it pass the failure up. Near the edge is usually right, because it knows whether anyone is still waiting. A layer close to the database wastes less earlier work when it retries, so there is a real argument. What is not arguable is doing both.

Then check the defaults. Your HTTP client, SDK, proxy, service mesh and job runner may each retry without being asked. Read their settings and turn off the ones you did not choose.

Retry only what can succeed next time: connection failures, timeouts on reads, "overloaded, try later". A bad request will be bad again. A write that timed out may have happened, so it needs an [idempotency key](/learn/designing-for-failure/idempotency) first.

## Wait, and wait unevenly

Backoff doubles the pause after each failure, up to a cap. Jitter makes each client's pause different, so that they do not all return in the same instant. The simple form, called full jitter, sleeps a random time between zero and the backoff:

```python
import random, time

def call(send, attempts=3, base=0.1, cap=2.0):
    for n in range(attempts):
        try:
            return send()
        except ConnectionError:
            if n == attempts - 1:
                raise
            time.sleep(random.uniform(0, min(cap, base * 2 ** n)))
```

This retries connection errors only, and the dependency must treat a repeat as safe.

## The budget is the part that saves you

A limit per request still lets a full outage triple your traffic. A budget limits retries across all requests. Google's book describes a client that retries only while retries are under 10% of its requests, on top of at most three attempts each.

For 1,000 requests a second against a dead dependency:

| Rule | Sent to the dependency |
| --- | --- |
| No retries | 1,000 a second |
| Three attempts each | about 3,000 a second |
| Three attempts, 10% budget | about 1,100 a second |

Amazon does the same with a token bucket: a retry takes a token, and when the bucket is empty retries slow to the refill rate. The AWS SDK has done this since 2016. gRPC has its own retry throttling, which you configure in the service config.

You can watch all of this in [the lunch-time retry storm](/incident/retry-storm) and step through it in the [retry story](/stories/a-retry-storm).

```size
small: Two attempts for reads, none for writes without a key, a second apart with jitter. Turn off library retries you did not choose.
medium: One retrying layer, three attempts, full jitter and a budget of about 10%. Graph retries as their own line.
large: Budgets enforced in the shared client or mesh, retries tagged so servers can refuse them first under load, and an alert on the retry ratio.
```

## Where it still bites

A budget per process behaves differently with 5 clients and with 5,000. A thousand small clients that each send one request have nothing to take a percentage of, so the server must also be able to [turn work away](/learn/designing-for-failure/load-shedding) cheaply. People are a retry layer as well: a user who presses the button again is outside every budget you have.

## When to skip retries

If the caller will repeat the work anyway, such as a job that runs every minute or a queue that redelivers, adding your own retries only multiplies. Fail once, loudly, and let the schedule do it.
