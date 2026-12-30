---
title: Most of your log bill is paid for lines nobody will read
summary: Decide what to log, in what shape, how long to keep it, and which kind of index you can afford.
level: design
minutes: 8
verified: 2026-12-31
terms: [structured logging, retention, Loki, Elasticsearch, correlation ID, log levels]
models: [numbers-before-opinions]
check:
  - q: A service writes one 500 byte line per request at 2,000 requests a second. About how much is that per day?
    options: ["About 860 MB", "About 86 GB", "About 8.6 GB", "About 2 TB"]
    answer: 1
    why: 2,000 x 500 bytes is 1 MB a second, and a day has 86,400 seconds, so about 86 GB before indexing and replicas.
  - q: You use Loki. Engineers want to search by order ID. Where should order_id go?
    options: ["In an index label", "In the metric name", "Nowhere, order IDs must not be logged", "In structured metadata or the line itself, not in a label"]
    answer: 3
    why: Each label combination is a separate stream. One stream per order gives a huge index and tiny chunks. Labels describe where logs come from.
  - q: During an outage, every failed request logs a full stack trace and the log pipeline falls behind. What would have helped most?
    options: ["A bigger log cluster with more disks and more nodes", "Sampling or rate limiting repeated errors, and counting them in a metric", "Turning on debug logging", "Keeping logs for longer"]
    answer: 1
    why: Error volume explodes exactly when you need the pipeline. A count carries the size of the problem, and a few examples carry the detail.
sources:
  - title: "Grafana Loki: Understand labels"
    url: https://grafana.com/docs/loki/latest/get-started/labels/
    note: Only labels are indexed, streams, low-cardinality labels, the default limit of 15
  - title: "Grafana Loki: Structured metadata"
    url: https://grafana.com/docs/loki/latest/get-started/labels/structured-metadata/
    note: Where high-cardinality fields go
  - title: "OpenTelemetry: Logs data model"
    url: https://opentelemetry.io/docs/specs/otel/logs/data-model/
    note: Standard fields, including severity, trace ID and span ID
  - title: "OWASP Logging Cheat Sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
    note: What to record and what to keep out
---
Logs are the signal that grows without anyone deciding it should. Each line is cheap to write and costs money to move, index, replicate and keep. The useful ones are a small share, and they are hard to find under the rest.

```predict
q: A service writes five lines of 400 bytes for each request, at 500 requests a second. Roughly how much per month?
options: ["About 26 GB", "About 260 GB", "About 2.6 TB"]
answer: 2
why: 5 x 400 x 500 is 1 MB a second. A 30 day month has about 2.6 million seconds, so about 2.6 TB.
```

## Write events, not sentences

A structured log is one record with named fields. Use the same names in every service, and always include time, severity, service, version and the trace ID.

```json
{"time":"2026-12-31T13:04:11.204Z","level":"error","service":"checkout","version":"v58",
 "trace_id":"0af7651916cd43dd8448eb211c80319c","msg":"payment declined by provider",
 "order_id":"8812","provider_ms":2140,"status":502}
```

One line per request with everything that matters beats six lines that each say part of it. You can filter `status>=500 and provider_ms>2000` without writing a regular expression under pressure.

Keep secrets, tokens, passwords, card numbers and personal data out. OWASP's cheat sheet lists what to exclude. Logs are copied to more places, and read by more people, than your database.

## Cut volume where it is made

In order of value:

1. Make the log level changeable while running, and keep debug off.
2. Count, do not narrate. "Cache miss" 4,000 times a second is a metric.
3. Sample repetitive success lines, and keep every error up to a rate limit. Record the sample rate on the line.
4. Drop health check and load balancer noise in the pipeline.
5. Keep recent logs searchable and move old ones to object storage. Set a retention per class: audit records follow the law, debug output does not deserve a month.

## The index is the bill

| Design | What is indexed | Good at | Pays for it with |
|---|---|---|---|
| Search engine (Elasticsearch, OpenSearch) | the content of fields | any search, fast | storage, memory, mapping upkeep |
| Label index (Loki) | a few labels only | cheap storage | scanning for text across wide ranges |
| Columnar (ClickHouse and tools on it) | a sparse index, chosen columns | counting and grouping | choosing the sort order well |

With Loki, labels say where a line came from: service, environment, region. Every label combination is a stream, so order IDs, pod names and user IDs go in structured metadata or the line, not in labels. Loki's default limit is 15 index labels.

Choose by the question you ask most. "Show me this request" needs a trace ID in every line and little else. "Find any string anywhere for the last month" needs a full index, and you should check that anyone really does that.

```size
small: Logs to the platform's built-in viewer, structured, with a week or two of retention. No log cluster.
medium: One central store, label-based or managed. Trace IDs everywhere. A daily volume alert so a chatty deploy is noticed within a day.
large: A collector pipeline that filters and samples, tiers by age, a volume budget and a bill per team, and audit logs handled separately.
```

## Where it still bites

Errors arrive in floods. The deploy that fails every request also writes the most lines, and the pipeline lags just when you read it. Rate limit per message, and make logging non-blocking so a slow log sink cannot slow checkout.

Sampling breaks counting. If you keep 1 in 100 successes, any count from logs must multiply by 100. Count with metrics.

## When to ignore this lesson

Security and audit trails are different. Who changed a permission, who exported data: keep all of it, tamper-resistant, for as long as the rules say. Never sample it to save money. And if your total volume is a few gigabytes a month, spend the afternoon on something else.
