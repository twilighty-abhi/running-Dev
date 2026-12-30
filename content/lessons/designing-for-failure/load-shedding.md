---
title: A full server should say no quickly, or it ends up saying yes to nobody
summary: Cap the work you accept, turn the rest away cheaply, and decide in advance what goes first.
level: design
minutes: 10
verified: 2026-12-31
terms: [load shedding, backpressure, goodput, rate limiting, queue limit, admission control]
models: [queues-explode, numbers-before-opinions]
check:
  - q: A server finishes 1,000 requests a second. 1,500 arrive, clients give up after 2 seconds, and the queue has no limit. What happens after ten seconds?
    options: ["About 1,000 good answers a second continue", "Useful work falls towards zero, as answers arrive late", "About 750 good answers a second continue", "The queue drains, because clients give up and leave"]
    answer: 1
    why: After ten seconds 5,000 requests wait, five seconds of work. The server is busy answering people who have left.
  - q: What is the difference between rate limiting and load shedding?
    options: ["They are two names for the same mechanism", "Rate limits apply to reads, shedding to writes", "A limit caps one client, shedding protects the server", "Shedding happens in the load balancer and nowhere else"]
    answer: 2
    why: Every client can be within its quota and the server still be overloaded. You usually need both, and they answer with different status codes.
  - q: During overload, which request should a server drop last?
    options: ["The load balancer's health check", "A search engine crawler", "A background prefetch", "An analytics event"]
    answer: 0
    why: A server that misses health checks is removed, which gives its share to the others and can start a cascade.
sources:
  - title: "Amazon Builders' Library: Using load shedding to avoid overload"
    url: https://builder.aws.com/content/3Eun1EEyX6p2e3VYNyRLSJzLuMV/using-load-shedding-to-avoid-overload
    note: Goodput, testing past breaking, cheap rejection, priorities and queue age
  - title: "Google SRE Book: Handling Overload"
    url: https://sre.google/sre-book/handling-overload/
    note: Criticality classes and client-side throttling
  - title: "Google SRE Book: Addressing Cascading Failures"
    url: https://sre.google/sre-book/addressing-cascading-failures/
    note: Short queues, returning 503 above a limit, LIFO and CoDel
  - title: "Amazon Builders' Library: Avoiding insurmountable queue backlogs"
    url: https://builder.aws.com/content/3EuRcgkTP1MI0c7zM8W6HL3WIqA/avoiding-insurmountable-queue-backlogs
    note: Message age as a signal and backlog recovery
---
Every server has a rate it can finish. Arrivals above that rate do not get done slower. They pile up, and the server spends its effort on requests whose senders stopped waiting. The number that matters is goodput: answers that are correct and arrive in time to be used.

```predict
q: A server can finish 1,000 requests a second. 1,500 arrive every second, clients wait 2 seconds, and requests queue in order. After how long is every new answer too late?
options: ["About 0.5 seconds", "About 4 seconds", "About 40 seconds", "It stays at 1,000 good answers a second"]
answer: 1
why: The queue grows by 500 a second. At 2,000 waiting, a newcomer needs 2 seconds just to reach the front. That is 4 seconds after the overload starts.
```

## Bound the queue

A queue is for smoothing a short bump. Size it from how long a request may wait:

`queue limit = finish rate x longest useful wait`

At 1,000 a second and 100 ms of acceptable waiting, that is 100. The one-hundred-and-first gets an immediate 503. It is a bad answer, but a fast one, and the client can go elsewhere.

Try it in [the queueing lab](/labs/queueing): push the load towards 100% and watch what the limit does to the slowest requests.

```python
import threading

slots = threading.BoundedSemaphore(200)

def handle(request, work):
    if request.path == "/healthz":
        return work(request)
    if not slots.acquire(blocking=False):
        return 503, {"Retry-After": "2"}, "busy"
    try:
        return work(request)
    finally:
        slots.release()
```

Two hundred requests in progress, and the rest refused before any expensive work. Refusal must be cheap: if saying no logs a stack trace or opens a database connection, shedding will not save you.

Also drop requests that waited too long, checking age as you take them off the queue. Under sustained overload, serving the newest first (LIFO) helps more people than serving the oldest, whose senders have likely gone.

## Decide the order of sacrifice

Not all requests are equal, and overload is the wrong time to argue about it. Google tags each request with one of four levels of criticality and passes the tag down the call chain. A simple ordering for a small shop:

1. Health checks.
2. Finishing something started: paying for a basket.
3. Starting something: browsing and searching by people.
4. Anything a machine can repeat later: crawlers, prefetch, reports.

## Backpressure

Where you control the sender, tell it to slow down instead of dropping its work: a bounded queue that blocks the producer, or a 429 with a `Retry-After`. A public website cannot push back on the public, so it sheds.

```size
small: A connection limit and request timeout at the proxy, and a `statement_timeout` on the database. That is shedding, and it is enough.
medium: A concurrency limit in the app, health checks exempt, one priority split between people and background work, and a load test that goes past breaking.
large: Criticality carried between services, clients that throttle themselves when refused, and adaptive limits in place of fixed ones.
```

## Where it still bites

A shedding server can hide the need to grow: if it sheds at the CPU level your autoscaler aims for, the autoscaler never fires. Fast rejections also flatter your latency graph, so measure successful requests apart from refused ones.

Queues that survive restarts have the opposite problem. They keep everything. After an hour with a consumer down, a system with twice the capacity of its arrival rate needs another hour to catch up. Alert on the age of the oldest message, not on the count alone.

## When not to shed

Work you must not lose, such as an accepted order, belongs in a durable queue where it waits. Shed at the door, before you have promised anything.
