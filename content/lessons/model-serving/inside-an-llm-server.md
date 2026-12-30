---
title: A language model server does two different jobs on one GPU, and they fight
summary: Explain a latency problem in terms of prefill, decode, batching and the cache, and pick the setting that addresses it.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: vLLM 0.36
terms: [prefill, decode, continuous batching, PagedAttention, chunked prefill, prefix caching, preemption]
models: [find-the-constraint, queues-explode]
check:
  - q: Streaming answers stutter whenever someone submits a very long document. What is happening?
    options: ["The network to the client is congested", "A large prefill shares GPU steps with everyone's decoding", "The model is being reloaded", "Tokens are being billed"]
    answer: 1
    why: Reading a long prompt is heavy compute, and steps that carry it take longer for the answers being generated beside it.
  - q: Every request starts with the same 3,000 token system prompt, then the current time. Prefix cache hits are near zero. Why?
    options: ["The prompt is too long to cache", "The time is near the start, so every request differs from the first changed token onward", "Caching needs a second GPU", "The cache stores generated answers only, never prompts"]
    answer: 1
    why: A block's identity covers all the tokens before it. Put fixed text first and variable text last.
  - q: Latency jumps and logs report preempted requests. What is short?
    options: ["CPU", "Disk", "Space in the KV cache", "Network sockets"]
    answer: 2
    why: The engine pauses a request and recomputes its cache later when there is no room for everything in progress.
sources:
  - title: "Orca: iteration-level scheduling (OSDI 2022)"
    url: https://www.usenix.org/conference/osdi22/presentation/yu
    note: Why batching whole requests fails for generation
  - title: "Efficient memory management for LLM serving with PagedAttention"
    url: https://arxiv.org/abs/2309.06180
    note: Block-based cache and the throughput gain
  - title: "Sarathi-Serve (OSDI 2024)"
    url: https://www.usenix.org/conference/osdi24/presentation/agrawal
    note: Chunked prefill
  - title: "vLLM: Optimization and tuning"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/configuration/optimization.md
    note: Preemption, chunked prefill on by default, decode priority
  - title: "vLLM: Automatic prefix caching"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/automatic_prefix_caching.md
    note: How a changed token affects reuse
  - title: "vLLM: Speculative decoding"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/speculative_decoding/README.md
    note: Methods and when they help
---
One request to a language model has two halves with opposite appetites. Almost every tuning decision is about keeping them out of each other's way.

**Prefill** reads the whole prompt in one go, many tokens in parallel. It is mostly limited by arithmetic speed, and it decides how long until the first token. **Decode** then produces one token at a time, each needing a pass over the weights. It is mostly limited by how fast memory can be read, and it decides how fast the answer streams.

```predict
q: A server is generating 50 answers at once. A 20,000 token prompt arrives. What do the 50 users notice, if nothing is done about it?
options: ["Nothing, the GPU does both at once for free", "Their answers pause while the long prompt is read", "Their answers get shorter", "Their connections drop"]
answer: 1
why: The GPU has a fixed amount of work it can do per step. A step that reads 20,000 tokens is a long step.
```

## Continuous batching

Batching whole requests means everyone waits for the longest answer. The Orca paper proposed scheduling one model step at a time instead: after each step, finished requests leave and waiting ones join. This is **continuous batching**, and every serious engine does it. The GPU stays full without anyone waiting for a stranger's essay.

## The cache, in pages

Each active request keeps keys and values for its tokens ([the memory sum](/learn/model-serving/will-it-fit)). Reserving space for the longest possible answer wastes most of it. **PagedAttention** borrows an idea from operating systems: split the cache into small blocks that need not sit together, and hand them out as tokens arrive. The vLLM paper reports 2 to 4 times the throughput of earlier systems at the same latency.

When the blocks run out, the engine **preempts**: it drops one request's cache and recomputes it later. The request survives, late.

## Chunked prefill

Split a long prompt into pieces and put each piece in a step beside the ongoing decodes. Sarathi-Serve reported 2.6 to 3.7 times higher serving capacity than the vLLM of that time under tail latency limits. In current vLLM it is on by default whenever possible, and decodes are scheduled first.

The dial is `--max-num-batched-tokens`, the token budget of one step. A smaller budget gives smoother streaming and slower first tokens; a larger one the reverse.

## Prefix caching

If two requests begin with the same tokens, the cache blocks for that beginning can be reused, skipping most of the prefill. System prompts, tool descriptions and chat history all qualify.

It matches from the start only. One different token means that block and every later one are computed again. So order the prompt: fixed instructions, then tools, then documents, then this user's question. A timestamp or request ID at the top destroys the saving.

With several replicas it helps only if the request lands where the blocks are, which makes routing matter ([routing](/learn/model-serving/multi-gpu-and-routing)).

## Speculative decoding

A cheap guesser proposes several tokens, and the large model checks them in one step, keeping those it agrees with. The output stays the same kind of output; you get it sooner when guesses are good. vLLM's guide describes it as a way to cut inter-token latency at low to medium load. Its n-gram method, which guesses by copying earlier text, suits summaries and code edits and needs no second model. Under heavy load, rejected guesses take room that real requests wanted.

```size
small: Defaults. Order your prompts so that the fixed part comes first.
medium: Cap context and answer length, watch preemptions and the prefix cache hit rate, and tune the step budget against your latency targets.
large: Separate pools for long and short requests, prefix-aware routing, and only then splitting prefill from decode.
```

## Where it bites

Every technique trades one latency for another or memory for time. Change one setting, replay the same load, keep or revert. Two changes at once teach nothing.

Identical requests can also give different answers at temperature zero, because the arithmetic depends on how requests are batched together. Tests must check properties of an answer, not exact text.

## When to skip it

At one request at a time there is no batching and no contention, so none of this changes what you should do. On a hosted API only prompt order is yours, and it is still worth getting right because cached input is usually cheaper.
