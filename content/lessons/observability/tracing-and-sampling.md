---
title: If you decide at the start which traces to keep, you will lose the failures
summary: Pass trace context through every hop, and choose a sampling method that matches the questions you need answered.
level: design
minutes: 9
verified: 2026-12-31
terms: [distributed tracing, span, traceparent, head sampling, tail sampling, context propagation]
models: [follow-one-request]
check:
  - q: You keep 1% of traces, chosen when the request enters. 1 request in 10,000 fails. Out of a million requests, about how many failed traces do you hold?
    options: ["About 100", "About 1", "All of them", "About 10,000"]
    answer: 1
    why: A million requests contain 100 failures, and 1% of those is one. The choice was made before anyone knew the request would fail.
  - q: Traces end at the point where a service puts a job on a queue. What is the likely reason?
    options: ["The queue is sampling the messages and dropping the traced ones", "The trace context was not copied into the message and read by the consumer", "Traces cannot cross queues", "The clocks differ"]
    answer: 1
    why: HTTP libraries often pass headers for you. A queue message is your own envelope, so something has to put the context in and take it out.
  - q: You add four tail-sampling collectors behind a plain load balancer. What goes wrong?
    options: ["Nothing, capacity grows in a straight line with each one", "Each trace is stored four times", "Spans of one trace land on different collectors, which each decide on a partial trace", "Sampling stops altogether"]
    answer: 2
    why: A tail sampler needs every span of a trace. Route by trace ID in a first tier, then sample in the second.
sources:
  - title: "W3C: Trace Context"
    url: https://www.w3.org/TR/trace-context/
    note: The traceparent header format
  - title: "OpenTelemetry: Sampling"
    url: https://opentelemetry.io/docs/concepts/sampling/
    note: Head and tail sampling and their limits
  - title: "OpenTelemetry Collector: tail sampling processor"
    url: https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md
    note: Same collector for all spans of a trace, defaults, beta stability
---
A trace is the story of one request: a tree of timed steps, called spans, that share an ID. It answers the question metrics cannot, which is where in the chain the time went for this request.

It only works if every hop passes the ID on. It is only affordable if you throw most of it away. Both choices decide what you will be able to see on a bad day.

```predict
q: One request in 5,000 takes ten seconds. You keep a random 1% of traces. At 50 requests a second, how often do you capture a slow one?
options: ["A few times a minute", "About once an hour", "About once every three hours"]
answer: 2
why: A slow request happens every 100 seconds, and you keep one in a hundred of them, so one every 10,000 seconds, a little under three hours.
```

## The header that does the work

The W3C standard is a header called `traceparent`:

```
traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01
             version - trace ID (32 hex) - parent span ID (16 hex) - flags
```

The last field's low bit says whether the caller recorded this trace. Each service keeps the trace ID, records its own span, and sends its span ID as the next parent.

Where chains break: message queues and job tables, hand-offs between threads in some runtimes, proxies that strip unknown headers, third parties, and services that speak an older header format. A queue consumer that processes many messages at once has many parents, and uses span links for that.

Put the trace ID in your logs. That one field joins the two, and it is useful even if you store no traces. At your public edge, do not trust an incoming sampled flag, or a stranger can make you record everything they send.

## Head or tail

**Head sampling** decides when the request starts. It is cheap, simple and random, and it cannot promise to keep the errors.

**Tail sampling** waits until the trace is complete, then keeps what is interesting: errors, slow requests, and a small random share of the rest. The price is state. A collector holds every span in memory while it waits, and all spans of a trace must reach the same instance.

The OpenTelemetry Collector's processor for this is in beta. It waits 30 seconds and holds 50,000 traces by default, and pushes out the oldest when full. Size it: 20,000 spans a second x 30 seconds x 1 KB a span is about 600 MB before overhead.

```yaml
processors:
  tail_sampling:
    decision_wait: 30s
    policies:
      - {name: errors, type: status_code, status_code: {status_codes: [ERROR]}}
      - {name: slow, type: latency, latency: {threshold_ms: 1000}}
      - {name: rest, type: probabilistic, probabilistic: {sampling_percentage: 1}}
```

## Do not count from samples

If you keep every error and 1% of successes, errors look a hundred times more common in your traces than they are. Produce request rates and latency from metrics, computed before any sampling, or store the sampling rate and weight each trace by it.

```size
small: Skip the tracing backend. A request ID in every log line does the job.
medium: Instrument with OpenTelemetry, propagate everywhere, head sample a few percent, keep all traces in staging.
large: Tail sampling in a routing tier keyed on trace ID and a sampling tier behind it, sized and monitored for dropped spans.
```

## Where it still bites

A trace shows what was instrumented. Time spent waiting for a connection from a pool, or in a garbage collection pause, appears as a gap inside a span with no explanation. Add spans around the waits that have hurt you.

Spans arriving after the decision can be judged again differently, unless the sampler remembers its decisions.

## When to ignore this lesson

One service and one database do not need distributed tracing. A slow query log and request timing will tell you the same things. Tracing earns its cost when a request crosses enough boundaries that nobody can say where it went.
