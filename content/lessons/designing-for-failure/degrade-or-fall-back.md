---
title: A fallback you never run is a second outage waiting its turn
summary: Choose between doing less and doing it another way, and keep whatever you choose exercised.
level: design
minutes: 9
verified: 2026-12-31
terms: [graceful degradation, fallback, failover, circuit breaker]
models: [smallest-version, make-it-visible]
check:
  - q: The recommendations service is down. Which response degrades without adding a new risk?
    options: ["Compute recommendations from the main database instead", "Show the page without that panel", "Retry until it answers", "Switch to a second recommendation engine that is normally idle"]
    answer: 1
    why: Doing less removes work and needs no new path. The other choices add load to something else or run code that nobody has watched in production.
  - q: When a cache fails, web servers query the database directly. The cache is there because the database cannot carry the traffic. What is wrong?
    options: ["Nothing, it keeps the site up", "The database will receive the load it was never able to take", "The cache should be bigger", "The servers should cache locally as well"]
    answer: 1
    why: The fallback moves the whole load to the part the cache was protecting, so a partial failure becomes a full one.
  - q: You must keep a second way of doing something critical. What makes it trustworthy?
    options: ["A detailed, current runbook", "Unit tests for the second path", "Real traffic through it daily", "A yearly review of its code"]
    answer: 2
    why: A path carrying real traffic every day has real capacity, current credentials and known bugs. That makes it failover and no longer a fallback.
sources:
  - title: "Amazon Builders' Library: Avoiding fallback in distributed systems"
    url: https://builder.aws.com/content/3EuS9Sakq7L3VLQIF3qzfMfke1Y/avoiding-fallback-in-distributed-systems
    note: The 2001 cache fallback outage and the alternatives
  - title: "Amazon Builders' Library: Timeouts, retries, and backoff with jitter"
    url: https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
    note: The doubts about circuit breakers and the token bucket alternative
  - title: "Google SRE Book: Addressing Cascading Failures"
    url: https://sre.google/sre-book/addressing-cascading-failures/
    note: Graceful degradation and the unused code path
---
When a part fails you have two choices. You can do less: show the menu without ratings. Or you can do the same thing another way: the cache is gone, so ask the database. The first is usually sound. The second looks like diligence and is often the most dangerous code you own.

```predict
q: Product pages read delivery times from a cache because the database cannot serve that many reads. A developer adds "if the cache is down, read the database". What happens on the day every cache fails at once?
options: ["Pages load a little more slowly", "The database locks up, and its users stop", "Only delivery times go missing", "The caches get time to recover"]
answer: 1
why: Amazon describes exactly this from around 2001. The direct queries locked up the database, which fulfilment centres also needed.
```

## Why the other way fails you

The fallback runs rarely, so its bugs stay hidden. Its permissions expire, its capacity was never sized, and nobody remembers how it works. Then it starts, on every server at once, during a failure. It is usually slower or heavier than the main path, or you would have used it all the time.

In Amazon's account the fallback turned "delivery speeds are missing" into "no pages load", and took fulfilment with it.

## What to do instead

- **Fail that part, clearly.** Return an error for the panel, and let the page render. Callers that already retry can handle it.
- **Do less.** Serve the last known value with its age. Drop images, personalisation and exact counts.
- **Make the main path better.** An extra cache node is often cheaper than a second design.
- **Push the data ahead of need.** If the server already holds the delivery zones, there is no call to fail.
- **Turn the fallback into failover.** Use both paths every day, so each is proven.

Degrading is a product decision as much as an engineering one. Write it as a table before the outage, and get the product owner to agree:

| If this is down | Customers see | Money at risk |
| --- | --- | --- |
| Ratings | Menu without stars | None |
| Live courier map | "On the way", no map | Support calls |
| Payment provider | "Pay on delivery" for existing customers | Fraud, decided by finance |

The last row is a fallback. If you keep it, send a small share of real orders through it every day.

## Circuit breakers

A circuit breaker stops calling a failing dependency after errors pass a threshold, then tries again later. It saves threads and time. It also adds a second mode that is hard to test, and Amazon's writers say it can slow recovery, preferring a token bucket on retries. If you use one, make its state visible on a dashboard and test the half-open step.

```size
small: Catch the error, hide the feature, log it. A missing panel is a fine plan.
medium: A short table of what degrades and how, a flag for each, and a monthly day when you switch one off on purpose.
large: Degradation levels defined per service and rehearsed under load, with no fallback path that carries no daily traffic.
```

## Where it still bites

Degraded mode is also a path. The Google SRE book warns that code you never use often does not work, and suggests running a few servers near overload to keep it exercised. A feature flag that hides a panel is simple. A "lite" rendering pipeline is a second product.

And a degraded system can look healthy. Count degraded responses and alert on them, or you will run without ratings for a month.

## When to ignore this advice

When returning an error can hurt someone, as with a door lock or a safety check, you need a second way. Then pay its full price: capacity for the whole load, daily use, and an owner.
