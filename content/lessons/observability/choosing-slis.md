---
title: If the server measures itself, it misses the requests that never arrived
summary: Pick a few indicators that a customer would recognise, and choose where to measure them.
level: design
minutes: 8
verified: 2026-12-31
terms: [SLI, service level indicator, availability, latency, freshness]
models: [make-it-visible, follow-one-request]
check:
  - q: Your availability indicator is computed from the application's own request logs. The app crashes and returns nothing for ten minutes. What does the indicator show?
    options: ["A sharp drop to zero for the whole ten minutes", "Little or nothing, because requests that never reached the app are not logged", "The same drop the load balancer sees", "An error, which the dashboard marks red"]
    answer: 1
    why: A dead process logs no failures. Measured at the load balancer, the same ten minutes are full of 502 and 503 responses.
  - q: A report job runs every hour. Customers care that the numbers on screen are recent. Which indicator fits best?
    options: ["CPU time of the job", "Share of job runs that exit with code 0", "Share of page views that showed data younger than one hour", "Average job duration"]
    answer: 2
    why: A job can exit cleanly and publish nothing. Freshness as the reader sees it catches that. Exit codes and durations are causes.
  - q: Why write the indicator as good events divided by valid events?
    options: ["It is the only form that Prometheus can store and query", "Every indicator then runs from 0 to 100%, so one set of targets and alerts works for all", "It removes the need for latency thresholds", "It makes numbers look better than averages do"]
    answer: 1
    why: A common shape means a common error budget, common burn-rate rules and one kind of report. Latency still needs a threshold to decide what counts as good.
sources:
  - title: "Google SRE Workbook: Implementing SLOs"
    url: https://sre.google/workbook/implementing-slos/
    note: Good over valid events, specification and implementation, the menu of SLI types and measuring points
  - title: "Google SRE Book: Service Level Objectives"
    url: https://sre.google/sre-book/service-level-objectives/
    note: Start from what users care about, use percentiles, keep few
---
A service level indicator (SLI) is a number that says how well you are serving. The hard part is not the maths. It is choosing something that goes down when a customer is unhappy and stays up when they are not.

Write every indicator the same way: good events divided by valid events. "99.7% of checkout requests succeeded in under 800 ms" can be targeted, budgeted and alerted on. "Average response time is 210 ms" cannot.

```predict
q: A browser cannot reach your site because a DNS record is wrong. Your server-side error rate is...
options: ["100%", "Unchanged at about zero", "Rising slowly"]
answer: 1
why: No request arrives, so no request fails. Only something outside your system, a probe or code in the browser, can see this.
```

## Write the promise first, then the measurement

The SRE Workbook separates two things. The **specification** is what the customer should get, such as "the home page loads in under 100 ms". The **implementation** is how you actually count it. One specification has several implementations, and each trades accuracy for coverage and cost.

| Measured at | Good for | Misses |
|---|---|---|
| Application logs or metrics | cheap, rich detail | crashes, requests that never arrived |
| Load balancer | most server failures, already collected | DNS, CDN, the network, wrong content |
| Outside probe | the whole path, works with no traffic | the variety of real users |
| Browser or app | what the person saw | noisy, includes networks you do not run |

Start with the load balancer if you have one. It is already counting, and it sees your app fall over. Add one outside probe for the path to your front door. Move closer to the user only when an incident shows you what you missed.

## Pick from the shape of the system

| Kind of system | Indicators worth having |
|---|---|
| Serves requests | availability, latency, quality (was it a degraded answer?) |
| Processes data | freshness, correctness, coverage |
| Stores data | durability |

Keep the list short. The Workbook recommends five or fewer types, for the functions that matter most. Tiffin, our lunch app, needs perhaps three: can people place an order, does it happen quickly enough, and does the kitchen screen show new orders within a few seconds.

Latency needs a threshold to become good-over-valid, so count the share of requests under the line. Use two lines if you care about the tail, for example 90% under 300 ms and 99% under 2 s. Decide on purpose whether errors count in latency. Leaving fast failures in the "fast enough" pile rewards the service for breaking quickly.

## Define valid, or argue later

Health checks, load tests, bots and requests you rejected on purpose are the usual disputes. A 404 for a mistyped URL is the service working. A 404 because a deploy lost a route is not, and no status code rule will tell them apart. The Workbook's worked example counts 5xx as bad and everything else as good. That is a fine first cut. Write it down, with the query, next to the target.

```promql
sum(rate(http_requests_total{job="checkout", code!~"5.."}[30d]))
/
sum(rate(http_requests_total{job="checkout"}[30d]))
```

```size
small: One indicator, the outside probe on your most important journey. Count successful checks over all checks.
medium: Availability and latency for two or three journeys, measured at the load balancer. Review them monthly against support tickets.
large: Indicators per journey and per customer tier, with browser measurements for the pages that earn money and freshness for the pipelines behind them.
```

## Where it still bites

One ratio over everything averages away the people who are suffering. A service can show 99.9% while every request from one region fails. Keep the dimensions that matter, and look at them.

Test your indicator against history. Take the last three incidents customers noticed and check that the number moved each time. If it did not, the indicator is wrong, however tidy the dashboard looks.

## When to ignore this lesson

An internal tool used by six colleagues who sit next to you does not need indicators. They will tell you. Come back to this when someone depends on the service and cannot.

Next, decide how much failure is acceptable, in [error budgets](/learn/observability/error-budgets).
