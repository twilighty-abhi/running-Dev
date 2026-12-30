---
title: Page on what customers feel, not on what machines do
summary: Decide which signals may wake a person, and move everything else to a ticket or a dashboard.
level: operate
minutes: 8
verified: 2026-12-31
terms: [golden signals, RED, USE, alert fatigue, paging]
models: [count-the-pagers, make-it-visible]
check:
  - q: A nightly batch job drives one server to 95% CPU for two hours. No request gets slower or fails. What should the alerting do?
    options: ["Page, because 95% is close to the limit", "Show it on a dashboard and send nothing", "Email the whole team each night", "Page only if it lasts longer than an hour"]
    answer: 1
    why: High CPU is a possible cause of harm, and here there is no harm. A page asks a person to act, and there is nothing to do. A duration only delays the same useless page.
  - q: Checkout returns errors to 4% of customers. Every host metric looks normal. Which alert would have caught this?
    options: ["A CPU alert with a lower threshold", "A memory alert on each node", "An alert on the share of checkout requests that fail", "A disk space alert"]
    answer: 2
    why: A symptom alert catches causes you never predicted, including a bad setting or a broken payment provider. Host alerts only see the failures that happen to move a host metric.
  - q: Which of these cause alerts still deserves a page?
    options: ["The disk holding the database will be full in four hours", "One of six web servers restarted once", "A cache hit rate fell by two points", "A replica is using more memory than usual"]
    answer: 0
    why: A full disk gives no symptom until everything stops, and it needs a person soon. The other three either heal themselves or can wait for working hours.
sources:
  - title: "Google SRE Book: Monitoring Distributed Systems"
    url: https://sre.google/sre-book/monitoring-distributed-systems/
    note: Golden signals, symptoms and causes, black-box and white-box, the tests for a page
  - title: "Rob Ewaschuk: My Philosophy on Alerting"
    url: https://docs.google.com/document/d/199PqyG3UsyXlwieHaqbGiWVa8eMWi8zzAn0YfcApr8Q/mobilebasic
    note: Alert on symptoms, keep causes for dashboards, the exceptions for cliffs
  - title: "Brendan Gregg: The USE Method"
    url: https://brendangregg.com/usemethod.html
    note: Utilisation, saturation and errors for every resource
  - title: "Grafana Labs: The RED Method"
    url: https://grafana.com/blog/the-red-method-how-to-instrument-your-services/
    note: Rate, errors and duration for every service
---
Most noisy rotas are built from good intentions. Someone added a CPU alert after one incident, a memory alert after the next, and a restart alert because it was easy. Each one is defensible. Together they train people to press acknowledge without reading.

A page should mean that customers are being hurt now, or will be very soon, and that a person can do something about it. Everything else is a ticket or a graph.

```predict
q: A service has alerts on CPU, memory, disk, restarts and database connections. It has none on failed requests. A config change makes every payment fail. What happens?
options: ["The CPU alert fires first", "The connection alert fires first", "Nothing, until a customer complains"]
answer: 2
why: A rejected payment is cheap to serve. CPU, memory and disk may even improve. You measured the machines and nobody measured the thing the machines are for.
```

## Three lists that stop you forgetting something

Google's SRE book names four golden signals for a user-facing system: latency, traffic, errors and saturation. Saturation means how full the most limited part is. Two shorter lists split the same idea by what you are looking at.

| Method | For each | Watch | Answers |
|---|---|---|---|
| RED (Tom Wilkie) | service | rate, errors, duration | Are callers getting what they asked for? |
| USE (Brendan Gregg) | resource | utilisation, saturation, errors | What is running out? |

RED is where pages come from. USE is where you look after the page arrives. Gregg applies USE to software limits too, such as thread pools and locks, and those are often the thing that is actually full.

Two traps in latency. Measure failed requests separately, because a fast 500 makes the average look better while the service gets worse. And do not use the mean: the SRE book's example is a 100 ms average at 1,000 requests a second where 1% of requests could easily take 5 seconds. That is ten people every second.

## The test for a page

Ask four things of every paging rule:

1. Is it urgent? Could it wait until morning?
2. Can a person act on it?
3. Are users seeing it, or about to?
4. Does it need thought? If the response is the same three commands every time, script them.

A rule that fails any of the four becomes a ticket with an owner, a line on a dashboard, or nothing. Do not send it to a shared chat channel "for visibility". A channel full of alerts is read by nobody, and it gives everyone the belief that someone else is reading it.

## Measure from outside and from inside

A probe that behaves like a customer (black-box monitoring) only fails when something is really wrong, which makes it a good source of pages, and it works at 4 a.m. with no traffic. Internal metrics and logs (white-box) see what retries are hiding and where the time went. You need one outside probe on day one, and it must run somewhere that does not fail when you do.

```size
small: One outside probe on the home page and one on the thing that earns money, both paging your phone. Error tracking in the app. No host alerts except disk and certificate expiry.
medium: RED for each service from the load balancer or the app. Page on failed and slow requests. USE graphs per resource, unpaged. Review every page from the week in fifteen minutes.
large: Page only from service level objectives (see burn-rate alerts). Every page links to a runbook and a dashboard. Delete or demote rules that lead to no action, on a schedule.
```

## Where it still bites

Some cliffs have no symptom until you fall off: a disk filling, a quota, a certificate expiring, a queue of unprocessed jobs growing overnight. Page on these causes, sparingly, and write them as time left ("full in four hours") and not as a percentage.

Averages over all requests can also hide a symptom completely. If one large customer is one request in a thousand, their total outage is a 0.1% error rate. Slice the signals that matter by endpoint, region or customer tier.

## When to ignore this lesson

A team that has just launched and cannot yet say what normal looks like may page on almost anything for a week, to learn. Put an end date on it. And some teams own only a resource, such as a database platform: their callers' latency is their symptom, one layer down from the customer.

Next, turn "customers are hurt" into a number you can alert on, in [choosing SLIs](/learn/observability/choosing-slis).
