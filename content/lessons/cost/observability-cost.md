---
title: One label can cost more than the service it watches
summary: Estimate what metrics, logs and traces will cost before you ship them, and cut volume without losing the evidence.
level: design
minutes: 8
verified: 2026-12-31
applies: Amazon CloudWatch list prices, us-east-1, December 2026
terms: [cardinality, custom metric, log ingestion, sampling, retention]
models: [numbers-before-opinions, make-it-visible]
check:
  - q: A metric has labels for 50 pods, 20 routes and 5 status classes. How many series can it make?
    options: ["75", "1,000", "5,000", "50"]
    answer: 2
    why: 50 x 20 x 5 = 5,000. Labels multiply, they do not add.
  - q: Which is safest to cut first when the log bill is high?
    options: ["Audit logs", "Error logs", "Successful health check lines", "All logs older than a day"]
    answer: 2
    why: Health checks say nothing new after the first one. Audit and error records are what you need on a bad day.
  - q: Retention is cut from 90 days to 7 and the bill hardly changes. Why?
    options: ["Retention is free", "Most of the charge was ingestion, not storage", "Old logs are billed twice", "The change takes a year"]
    answer: 1
    why: At CloudWatch list prices, ingesting a gigabyte costs as much as storing it for over a year. Cut what goes in.
sources:
  - title: "AWS price list: Amazon CloudWatch, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonCloudWatch/current/us-east-1/index.csv
    note: Log ingestion, log storage and custom metric prices
  - title: "Amazon CloudWatch pricing"
    url: https://aws.amazon.com/cloudwatch/pricing/
    note: How ingestion, storage and custom metrics are metered
  - title: "Prometheus documentation: metric and label naming"
    url: https://prometheus.io/docs/practices/naming/
    note: Each label combination is a new series, so avoid unbounded values
  - title: "Duolingo: reducing cloud spending"
    url: https://blog.duolingo.com/reducing-cloud-spending
    note: Savings from auditing service logs
---
Telemetry is the only part of the bill you can double with one line of code and no new traffic. A debug flag, a user ID in a label, a trace of every request: each is small to write and large to keep.

```predict
q: A service writes 1 KB of logs per request at 1,000 requests a second. At $0.50 per GB ingested, what is a month?
options: ["About $13", "About $130", "About $1,300", "About $13,000"]
answer: 2
why: 1 MB a second is about 86 GB a day, or 2.6 TB a month, so about $1,300 before storage.
```

## Estimate before you ship

**Logs:** `bytes per request x requests per second x 2.6 million seconds`. CloudWatch list price is $0.50 per GB ingested and $0.03 per GB-month stored, so ingestion dominates unless you keep data for more than a year.

**Metrics:** multiply the label values. One metric over 200 pods, 50 routes and 5 status classes is 50,000 series. As CloudWatch custom metrics that is 10,000 x $0.30 plus 40,000 x $0.10, about $7,000 a month, for one metric name. Add `user_id` and there is no upper limit.

**Traces:** spans per request times requests. Ten spans at 1,000 requests a second is 26 billion spans a month. Nobody reads them all.

## Cut in this order

1. Remove what says nothing: health checks, per-item debug lines, duplicate shippers.
2. Count instead of logging. A repeated event is a counter.
3. Bound your labels. Route templates, not raw paths. No IDs.
4. Sample traces and successful requests, keeping errors and slow ones. See [sampling](/learn/observability/tracing-and-sampling).
5. Tier by class: days for debug, weeks for application logs, what the law says for audit.

The details are in [logs worth paying for](/learn/observability/logs-worth-paying-for) and [cardinality](/learn/observability/cardinality). Duolingo wrote that many of its services were overspending on CloudWatch and that auditing their logs saved a lot.

Then give each service a volume budget and alert on the daily rate. The bill arrives too late; the byte count does not.

```size
small: The platform's built-in logs and a few metrics. Two weeks of retention. Set the log level to info.
medium: Alert on daily ingest per service, drop noise in the collector, head-sample traces, cap label values.
large: A pipeline you control that filters and routes, per-team volume budgets and bills, tail sampling, cold storage for what must be kept.
```

## Where it still bites

Per-host pricing turns many small nodes into a larger observability bill. A vendor's "custom metric" may count differently from a Prometheus series; read the definition before you estimate. And the incident that needs the debug line comes after you removed it, so keep a way to raise the level for one service for one hour.

## When to ignore this lesson

Never save money by dropping audit and security records you are required to keep, or that you would need to learn what an intruder did. And if telemetry is $30 a month, more detail is cheaper than one long outage.
