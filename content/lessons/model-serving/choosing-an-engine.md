---
title: Start with vLLM, and leave only for a reason you can measure
summary: Know what vLLM, SGLang, llama.cpp and TensorRT-LLM are each for, and benchmark the two that fit your traffic.
level: design
minutes: 9
verified: 2026-12-31
applies: vLLM 0.36, SGLang 1.0, TensorRT-LLM 1.3
terms: [vLLM, SGLang, llama.cpp, TensorRT-LLM, Ollama, inference engine]
models: [smallest-version, numbers-before-opinions]
check:
  - q: A developer wants to try a model on a laptop without a data centre GPU. Which engine fits?
    options: ["TensorRT-LLM", "llama.cpp, or a tool built on it", "A disaggregated vLLM pair", "A KServe cluster"]
    answer: 1
    why: llama.cpp runs GGUF models on CPUs, Apple silicon and consumer GPUs. The others are aimed at servers with accelerators.
  - q: A runbook tells you to run trtllm-build before serving. You are on TensorRT-LLM 1.3. What is true?
    options: ["The step is required", "The command was removed with the TensorRT backend", "It runs only on ARM", "It is optional, and faster if you run it"]
    answer: 1
    why: Version 1.3.0 made PyTorch the only backend and removed the build step. Old runbooks need rewriting.
  - q: A published chart shows engine A 30% faster than engine B. What do you do with it?
    options: ["Switch to A", "Treat it as a reason to test both on your model, hardware and prompt lengths", "Ignore benchmarks forever", "Run both in production and keep whichever complains less"]
    answer: 1
    why: Results depend on model, hardware, lengths, settings and version, and releases arrive every few weeks.
sources:
  - title: "vLLM releases"
    url: https://github.com/vllm-project/vllm/releases
    note: Version 0.36.0, the pace of releases, and breaking changes in 0.34
  - title: "SGLang README"
    url: https://github.com/sgl-project/sglang/blob/main/README.md
    note: Supported hardware
  - title: "SGLang v1.0.0 release notes"
    url: https://github.com/sgl-project/sglang/releases/tag/v1.0.0
    note: Removed options, stricter settings, router
  - title: "TensorRT-LLM v1.3.0 release notes"
    url: https://github.com/NVIDIA/TensorRT-LLM/releases/tag/v1.3.0
    note: TensorRT backend and trtllm-build removed
  - title: "llama.cpp server"
    url: https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md
    note: Parallel slots, continuous batching, metrics and API key
  - title: "Ollama FAQ"
    url: https://docs.ollama.com/faq
    note: Parallel requests, queue limit and listen address
  - title: "Ollama documentation: Context length"
    url: https://docs.ollama.com/context-length
    note: The default context by amount of VRAM
---
The engine is the part that turns GPU memory and GPU time into tokens. Four serious choices cover almost every case, and the default is not a hard call.

```predict
q: Which matters most when picking an engine for a team of two?
options: ["The highest number in a vendor benchmark", "That it supports your model on your hardware and you can operate it", "The programming language", "The number of configuration flags"]
answer: 1
why: A 20% speed gain is worth less than a model that loads on the day it is released and an error message you can search for.
```

## What each is for

| Engine | For | Cost |
|---|---|---|
| **vLLM** | General serving on GPUs, wide model and hardware support. The default | Fast-moving: releases every two to three weeks, with breaking changes |
| **SGLang** | The same ground, with attention to reusing shared prompt prefixes, and a wide hardware list | A second ecosystem to learn; 1.0 rejects settings it used to ignore |
| **TensorRT-LLM** | The most from NVIDIA hardware, with engineers to tune it | NVIDIA only; 1.3 removed the old engine-build path |
| **llama.cpp** | Laptops, CPUs, Apple silicon, edge boxes, mixed CPU and GPU | Not built for hundreds of concurrent users |

**Ollama** is a friendly local runner for developers and small internal tools. Its defaults say what it is for: a context that depends on your GPU memory (about 4,000 tokens below 24 GiB), one request at a time per model on most GPU setups, and it listens only on the local machine. Keep it there, or put something with authentication in front.

Hugging Face's Text Generation Inference is archived. Do not start on it.

## A first production command

```bash
vllm serve Qwen/Qwen3-8B \
  --max-model-len 16384 \
  --max-num-queued-reqs 64 \
  --api-key "$VLLM_API_KEY"
```

Two of those flags are limits, and they are the ones people skip. `--max-model-len` caps the context so one request cannot take the whole cache. `--max-num-queued-reqs` returns HTTP 503 once that many requests are in flight, where the default queue has no bound. Also add `--revision` with a commit hash so that a restart cannot fetch different weights.

The API key protects only some paths. [Securing model systems](/learn/model-serving/securing-model-systems) explains what stays open.

## Compare two on your own traffic

1. Take real prompt and answer lengths from your logs.
2. Run each engine with the same model, precision, GPUs and context limit.
3. Send requests at a fixed arrival rate and raise it until your latency target breaks.
4. Record that rate, and how long it took to make each engine work.

The winner is the higher rate at your target, unless the lower one is far easier to run. [Metrics that matter](/learn/model-serving/metrics-that-matter) has the details.

```size
small: Ollama or llama.cpp on the machine you have. Or an API, which needs no engine at all.
medium: One vLLM server with a context cap and a queue cap, pinned image digest and model revision.
large: A supported engine or two, each version tested with your models before rollout, and an owner who reads the release notes.
```

## Where it bites

Upgrades. vLLM 0.34 removed its old model runner, changed the default block size and began sizing the cache from free memory, so a `--gpu-memory-utilization` setting copied from an old manifest now takes capacity away. Never upgrade the engine and the model in the same change.

New model architectures can need a newer engine than the one you have pinned. That forces an upgrade on the model's schedule, so keep the engine upgrade path practised.

## When to skip it

If your provider offers the model you want at a price you accept, engines are their problem. If your appliance vendor ships a supported container, run that and spend the time on limits and monitoring. Switching engines for one benchmark, with no user waiting for the gain, is work with no customer.
