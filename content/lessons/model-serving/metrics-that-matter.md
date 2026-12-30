---
title: A GPU at 100% tells you nothing; watch the queue and the wait for the first token
summary: Choose four latency and saturation signals, alert on them, and load test so the numbers mean something.
level: operate
minutes: 10
verified: 2026-12-31
applies: vLLM 0.36 metric names
terms: [TTFT, inter-token latency, TPOT, queue time, goodput, open-loop load test]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: The GPU utilisation gauge reads 100% with 2 requests running and with 60. What does it measure?
    options: ["How close the server is to its limit", "That something was running during the sample period", "Memory in use", "Tokens per second"]
    answer: 1
    why: It is a duty cycle. It cannot distinguish a little work from a full batch.
  - q: A request takes 6 s in total, 1 s to the first token, and produces 101 tokens. What is the time per output token after the first?
    options: ["59 ms", "50 ms", "60 ms", "10 ms"]
    answer: 1
    why: (6 - 1) / (101 - 1) = 0.05 s. The first token is excluded from both the time and the count.
  - q: Your load tool starts a new request only when the last one finishes. The server slows down. What does the tool report?
    options: ["The true behaviour under overload", "A gentler picture, because it sends less when the server slows", "Higher throughput than the server has", "An error"]
    answer: 1
    why: A closed loop backs off with the server. Real users keep arriving.
sources:
  - title: "vLLM: Metrics"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/design/metrics.md
    note: Metric names and definitions
  - title: "NVIDIA: LLM benchmarking metrics"
    url: https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html
    note: TTFT, inter-token latency and why tools differ
  - title: "GKE: Best practices for autoscaling inference"
    url: https://docs.cloud.google.com/kubernetes-engine/docs/best-practices/machine-learning/inference/autoscaling
    note: Limits of GPU utilisation and memory as signals
  - title: "DCGM exporter default counters"
    url: https://github.com/NVIDIA/dcgm-exporter/blob/main/etc/default-counters.csv
    note: Which GPU metrics are exported by default
---
The gauge everyone puts on the dashboard is GPU utilisation. For a language model server it reads "busy" whether one person is waiting or a hundred.

```predict
q: Users say the assistant takes ages to start replying, then types normally. Which number is most likely bad?
options: ["Time between tokens", "Time to first token", "Total tokens per second", "GPU temperature"]
answer: 1
why: A slow start and normal typing means requests wait, or their prompts take long to read, before generation begins.
```

## The four to watch

| Signal | Plain meaning | vLLM metric |
|---|---|---|
| Time to first token (TTFT) | Wait, queue and prompt reading | `vllm:time_to_first_token_seconds` |
| Inter-token latency | How smoothly the answer streams | `vllm:inter_token_latency_seconds` |
| Waiting requests and queue time | Demand above capacity | `vllm:num_requests_waiting`, `vllm:request_queue_time_seconds` |
| Cache use and preemptions | How close memory is to full | `vllm:kv_cache_usage_perc` (0 to 1), `vllm:num_preemptions_total` |

A related number, time per output token (TPOT), is a per-request average: (total time - TTFT) / (output tokens - 1). Tools differ in whether the first token is counted, so never compare two tools' figures without checking.

```yaml prometheus-rules title="llm-rules.yaml"
groups:
  - name: llm-serving
    rules:
      - alert: SlowFirstToken
        expr: |
          histogram_quantile(0.95, sum by (le, model_name)
            (rate(vllm:time_to_first_token_seconds_bucket[5m]))) > 3
        for: 5m
      - alert: RequestsWaiting
        expr: sum by (model_name) (vllm:num_requests_waiting) > 5
        for: 5m
      - alert: CachePreemption
        expr: sum by (model_name) (rate(vllm:num_preemptions_total[5m])) > 0
        for: 10m
```

The thresholds are placeholders. Set them from what your users accept. Metric names have changed between releases, so check `/metrics` after an upgrade.

On the hardware side, DCGM (NVIDIA's GPU monitoring library) exports memory use and XID codes, which are driver error reports. Memory use says little about load, since engines claim the memory at startup.

## Count tokens, not requests

A 200 token question and a 50,000 token document are both "one request". Track prompt and generated token counts (`vllm:request_prompt_tokens` and `vllm:request_generation_tokens`), and read latency in buckets of prompt length. A flat request rate with a rising token count is how [this incident](/incident/gpu-queue) starts.

## Benchmark without fooling yourself

1. **Real lengths.** Sample prompt and answer lengths from logs, including the long tail.
2. **Fixed arrival rate** (open loop). Send 5 requests a second whether or not earlier ones finished.
3. **Raise the rate** step by step until a target breaks.
4. **Report percentiles,** and the rate at which you still met them.

The result is **goodput**: requests a second that met both the first-token and streaming targets. Throughput that misses the target is no use to the person waiting.

Unique prompts matter too. Send the same prompt 10,000 times and prefix caching will flatter you.

```size
small: Log time to first token, total time and token counts per request. Look when someone complains.
medium: The four signals on one page, alerts on first-token time and waiting requests, and a load test before each engine or model change.
large: Targets per model and per length bucket, goodput as the capacity unit, and the same signals per tenant.
```

## Where it bites

Averages. A mean TTFT of 800 ms can hide one user in twenty waiting 15 seconds. Histogram buckets also cap what you can see; check that your target falls inside them.

Server metrics start when the request arrives at the server. A queue in your gateway or a slow client stream is invisible there, so measure TTFT at the client as well.

## When to skip it

On a personal or internal toy, one log line per request is enough. On a hosted API you cannot see the queue, so measure TTFT, errors and token counts from your side, per model, and leave the GPU metrics to the people who have GPUs.
