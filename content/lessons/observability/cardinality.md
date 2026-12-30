---
title: One label can multiply your metrics until Prometheus falls over
summary: Count series before you add a label, and know where high-cardinality detail belongs instead.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: Prometheus 3.x
terms: [cardinality, time series, labels, histogram, sample_limit, out of memory]
models: [numbers-before-opinions, blast-radius]
check:
  - q: A metric has labels for 40 routes, 4 methods and 5 status classes, on 50 pods. A developer adds a customer_id label and you have 2,000 customers. Roughly what happens to the worst case?
    options: ["It grows by 2,000 series", "It grows about 2,000 times, from 40,000 to 80 million", "It doubles", "Nothing, because Prometheus compresses labels"]
    answer: 1
    why: Each label multiplies the others. 40 x 4 x 5 x 50 is 40,000, and times 2,000 is 80 million. Compression shrinks samples, not the number of series.
  - q: You need the 95th percentile latency across 20 pods. Each exports a summary with a precomputed p95. What can you do?
    options: ["Average the 20 values and report that as the fleet p95", "Take the maximum and call it p95", "Not compute it correctly from these, so switch to histograms", "Multiply one value by 20"]
    answer: 2
    why: Quantiles cannot be combined after the fact. Histograms keep bucket counts, which add up correctly before the quantile is taken.
  - q: Prometheus is running out of memory after a release. Which action stops the growth at its source?
    options: ["Shorten retention from 30 to 15 days", "Add memory and restart", "Drop the new label at scrape time, then fix the code", "Scrape every 60 seconds and not every 15"]
    answer: 2
    why: Memory follows the number of active series. Retention affects disk, and a longer interval reduces samples while the series stay.
sources:
  - title: "Prometheus: Metric and label naming"
    url: https://prometheus.io/docs/practices/naming/
    note: No unbounded values such as user IDs in labels
  - title: "Prometheus: Instrumentation"
    url: https://prometheus.io/docs/practices/instrumentation/
    note: Keep most metrics below a cardinality of 10
  - title: "Prometheus: Storage"
    url: https://prometheus.io/docs/prometheus/latest/storage/
    note: Head block, write-ahead log, bytes per sample, disk planning
  - title: "Prometheus: Histograms and summaries"
    url: https://prometheus.io/docs/practices/histograms/
    note: Why histograms aggregate and summaries do not, and the preference for native histograms
  - title: "Prometheus: Native histograms specification"
    url: https://prometheus.io/docs/specs/native_histograms/
    note: Stable from 3.8, scraping is switched on by scrape_native_histograms
  - title: "Prometheus: Configuration"
    url: https://prometheus.io/docs/prometheus/latest/configuration/configuration/
    note: sample_limit fails the whole scrape when exceeded
---
Prometheus stores a **time series** for every distinct combination of metric name and label values. Not every metric: every combination. The label that looks harmless in a pull request is a multiplier on everything already there.

```predict
q: A request duration histogram has 12 buckets, plus sum and count. It is labelled by 50 routes and 5 status codes, and runs on 20 pods. How many series?
options: ["About 100", "About 5,000", "About 70,000"]
answer: 2
why: 50 x 5 x 20 is 5,000 label combinations, each with 14 series. That is 70,000, from one histogram.
```

## The multiplication

`series = values of label 1 x values of label 2 x ... x instances`

That is the worst case, since not every combination occurs, but estimate with it. Recent samples and the index of series live in memory, in what Prometheus calls the head block, so memory follows the number of active series. Disk is the smaller worry. At 1 to 2 bytes per sample, 100,000 series scraped every 15 seconds is about 6,700 samples a second, or under 1.2 GB a day.

Churn matters too. A pod name is a label value, so every deploy ends one set of series and starts another.

Never put these in a label: user or customer ID, email, request or trace ID, raw URL with identifiers in it, error message text, timestamp. The Prometheus docs suggest keeping most metrics' cardinality below 10, with only a handful going higher.

That detail is not worthless. It belongs in logs and traces, where each event carries its own fields and nothing multiplies.

## Find the culprit

```bash
curl -s http://localhost:9090/api/v1/status/tsdb |
  jq '.data.seriesCountByMetricName[:5], .data.labelValueCountByLabelName[:5]'
```

The first list names the biggest metrics. The second names the labels with the most values, which is usually your answer.

To protect the server, cap each scrape. If a target exposes more samples than `sample_limit`, the whole scrape fails, which is loud and intended.

```yaml
scrape_configs:
  - job_name: checkout
    sample_limit: 20000
    static_configs: [{targets: ["checkout:8080"]}]
    metric_relabel_configs:
      - {action: labeldrop, regex: customer_id}
```

A warning about `labeldrop`: if removing the label leaves two series with identical labels, they collide and samples are lost. It is a tourniquet. Fix the code.

## Histograms, and why not summaries

A **summary** computes quantiles inside each process. You cannot combine them, so a fleet-wide p95 is out of reach. A **classic histogram** counts observations per bucket, one series per bucket. Buckets add up, so you aggregate first and take the quantile last:

```promql
histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))
```

The estimate is only as sharp as your bucket edges, so put an edge at your latency target.

**Native histograms** store all buckets in one series, choose boundaries automatically and combine with each other. They have been stable since Prometheus 3.8, but scraping them must be switched on with `scrape_native_histograms`, and your client library must produce them. The Prometheus docs now say to prefer them where you can.

```size
small: You will not hit this. Still keep IDs out of labels, because the habit is free.
medium: One Prometheus. Set sample_limit on every job, look at the TSDB status page monthly, and treat a new label in review like a new database index.
large: Per-team series budgets, limits enforced in the shared store, a check in CI that lists new metrics and labels, and native histograms for latency.
```

## Where it still bites

The multiplier you did not write is the usual one: a library that labels by raw path, a status label holding error strings, or a scraper that attaches every Kubernetes label to every series. Read what the target actually exposes.

A limit also has a failure mode. When a scrape fails you lose all of that target's metrics, including the ones your alerts need. Alert on `up == 0` and set the limit well above normal, with room for growth.

## When to ignore this lesson

A label with 500 values can be right if you alert and budget by it, such as tenant on three important metrics. Decide it with the sum in front of you. And some stores are built for wide, high-cardinality events. They move the cost to scanning and storage. They do not remove it.
