---
title: Adopt OpenTelemetry at the edges first, and check each signal before you rely on it
summary: Move to a vendor-neutral pipeline without rewriting your instrumentation in one go.
level: design
minutes: 9
verified: 2026-12-31
applies: OpenTelemetry, status at the end of 2026
terms: [OTel, OTLP, collector, instrumentation, semantic conventions, zero-code]
models: [smallest-version, one-way-door]
check:
  - q: A team says "OpenTelemetry is stable, so we can move our Python logging to it this week". What should you check first?
    options: ["Whether the vendor has a logo on the project page", "The status of the logs signal in the Python SDK, which lags behind traces and metrics", "Whether the Collector is written in Python", "Nothing, stable means everything"]
    answer: 1
    why: Maturity is per signal and per language. At the end of 2026 Python traces and metrics are stable while its logs are still in development.
  - q: Why put a Collector between your services and the backend?
    options: ["The SDKs cannot send data to a backend unless one is in the path", "So that filtering, redaction, sampling and the choice of backend live in one place outside your code", "It makes traces shorter", "It replaces your database monitoring"]
    answer: 1
    why: SDKs can export directly. The Collector is worth it when you want to change what happens to telemetry without redeploying every service.
  - q: In a Collector pipeline, where does the memory limiter go?
    options: ["First, so it can push back before data piles up", "Last, just before the exporter", "It does not matter", "In a separate pipeline"]
    answer: 0
    why: As the first processor it refuses new data while memory is high, and receivers can tell senders to retry.
sources:
  - title: "OpenTelemetry Collector: OTLP/HTTP exporter"
    url: https://github.com/open-telemetry/opentelemetry-collector/blob/main/exporter/otlphttpexporter/README.md
    note: The otlp_http component name, and otlphttp as a deprecated alias
  - title: "OpenTelemetry: Status"
    url: https://opentelemetry.io/status/
    note: Stability per language and signal, Collector status mixed
  - title: "OpenTelemetry: Specification status summary"
    url: https://opentelemetry.io/docs/specs/status/
    note: Traces, metrics, logs, baggage and profiles maturity
  - title: "CNCF: OpenTelemetry project"
    url: https://www.cncf.io/projects/opentelemetry/
    note: Graduated on 11 May 2026
  - title: "OpenTelemetry: Zero-code instrumentation"
    url: https://opentelemetry.io/docs/concepts/instrumentation/zero-code/
    note: What you get without changing code, and what you do not
  - title: "OpenTelemetry Collector: memory limiter processor"
    url: https://github.com/open-telemetry/opentelemetry-collector/blob/main/processor/memorylimiterprocessor/README.md
    note: Put it first in the pipeline
  - title: "OpenTelemetry blog: Profiles enters public alpha"
    url: https://opentelemetry.io/blog/2026/profiles-alpha/
    note: Profiles are not yet for critical production use
---
OpenTelemetry (OTel) is a standard way to produce and move traces, metrics and logs: APIs and SDKs for your code, a wire protocol (OTLP), shared names for common attributes, and the Collector, which receives, processes and forwards. It graduated in the CNCF in May 2026.

It does not store or show anything. What it buys you is that changing backend stops meaning re-instrumenting every service.

```predict
q: Which part of an OTel move is hardest to undo later?
options: ["The backend you send it to", "The attribute names your dashboards and alerts are built on", "The version of the Collector you run"]
answer: 1
why: Exporters are a few lines of config. Names end up inside every query, alert and dashboard, so a rename breaks them quietly.
```

## Stable, but check which part

At the end of 2026:

| Signal | Where it stands |
|---|---|
| Traces | Stable in the specification and most language SDKs |
| Metrics | Specification API stable, SDK marked mixed. Most languages report stable |
| Logs | Specification stable, several languages (Python and JavaScript among them) still in development |
| Profiles | Public alpha, not for critical production use |
| Collector | Mixed. Every component states its own level |

Read the status page for your language before you plan, and the README of any Collector component you depend on.

## A route without a rewrite

1. **Put a Collector in the middle.** Point it at your current backend. Existing agents and scrapers can feed it, since it has receivers for many formats.
2. **Add zero-code instrumentation** to one service. It is available for Java, Python, JavaScript, .NET, Go and PHP, and covers the common libraries: HTTP, database clients, queues.
3. **Set the identity attributes**, starting with `service.name`, `service.version` and the environment. Without them everything arrives as anonymous.
4. **Add spans and attributes by hand** where your business lives. Automatic instrumentation does not know what an order is.
5. **Retire the old agents** one at a time, comparing both outputs for a week.

```yaml
receivers:
  otlp: {protocols: {grpc: {}, http: {}}}
processors:
  memory_limiter: {check_interval: 1s, limit_percentage: 80, spike_limit_percentage: 20}
  batch: {}
exporters:
  otlp_http: {endpoint: "https://telemetry.example.com"}
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp_http]
```

Older examples call that exporter `otlphttp`, which is now a deprecated alias.

The Collector listens on localhost by default. To take traffic from other machines you set the endpoint yourself, and then you must think about who can reach it.

## Where it runs

An **agent** beside each application, or on each node, adds host details and buffers locally. A **gateway** is a central pool where redaction, sampling, credentials and fan-out live. Small systems need neither. Larger ones usually run both.

Treat the Collector as production. Alert on data it refused or dropped. A pipeline that loses telemetry quietly is an outage you discover during another outage.

```size
small: SDK or zero-code straight to a hosted backend. No Collector.
medium: One Collector, or an agent per node, exporting to one backend. Redact secrets there.
large: Agents plus a gateway pool, a queue if the backend cannot absorb bursts, per-team quotas, and a named owner for attribute names.
```

## Where it still bites

Baggage, which carries key and value pairs along with a request, travels in headers to whoever you call, including third parties. Never put personal data or secrets in it.

Upgrades can rename attributes as conventions settle. Test dashboards and alerts against a new SDK version before the fleet gets it.

## When to ignore this lesson

A single application on one vendor's agent that works and costs little has no reason to move this quarter. Use OTel for the next service, and migrate the old one when you next have a reason to touch it.
