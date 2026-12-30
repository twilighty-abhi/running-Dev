---
title: The weights are the part of GPU memory you can predict; the conversations are what fill it
summary: Work out whether a language model fits a GPU, and for how many users at once, before you rent one.
level: design
minutes: 10
verified: 2026-12-31
terms: [VRAM, weights, KV cache, concurrency, context length, grouped-query attention]
models: [numbers-before-opinions]
check:
  - q: A model has 32 layers, 8 key-value heads of 128 numbers, stored in 16 bits. What does each token in the cache cost?
    options: ["About 128 KB", "About 4 KB", "About 2 MB", "Nothing until the answer is finished"]
    answer: 0
    why: 2 (keys and values) x 32 x 8 x 128 x 2 bytes = 131,072 bytes. It is held for every token of every active conversation.
  - q: Your 8 billion model fits a 24 GB card with room for three 8,000-token conversations. What gives the most extra room with the least work?
    options: ["A second server process on the same card", "An 8-bit version of the weights, after testing its answers", "A faster CPU", "Shorter model names"]
    answer: 1
    why: Halving 16 GB of weights frees 8 GB, which takes the room from about 3 conversations to about 11. A second process would load the weights again.
  - q: Users start pasting 32,000-token documents instead of 2,000-token questions. Request rate is unchanged. What happens?
    options: ["Nothing changes, because the same number of requests arrive", "Each request holds up to 16 times the cache, so far fewer run at once and others wait", "The weights grow", "The GPU clocks down"]
    answer: 1
    why: Cache use follows tokens held, not requests. Count tokens.
sources:
  - title: "vLLM: Optimization and tuning"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/configuration/optimization.md
    note: Preemption when the KV cache is full, and what to change
  - title: "vLLM: Quantized KV cache"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/quantization/quantized_kvcache.md
    note: Storing the cache in 8 bits
  - title: "vLLM v0.34.0 release notes"
    url: https://github.com/vllm-project/vllm/releases/tag/v0.34.0
    note: The KV cache is sized from memory free after warm-up
  - title: "Llama 3.1 8B Instruct configuration"
    url: https://huggingface.co/unsloth/Llama-3.1-8B-Instruct/raw/main/config.json
    note: 32 layers, 8 key-value heads, head size 128
  - title: "Llama 3.1 70B Instruct configuration"
    url: https://huggingface.co/unsloth/Meta-Llama-3.1-70B-Instruct/raw/main/config.json
    note: 80 layers and 8 key-value heads
---
You can read the size of a model on its download page. The memory that runs out is the other one, which depends on what your users type.

A GPU has its own memory, **VRAM**, and a serving engine needs three things in it: the weights, a cache for each conversation, and working space.

```predict
q: A 70 billion parameter model in its published 16-bit form. Two GPUs with 80 GB each. Does it serve even one user?
options: ["Yes, with plenty to spare", "Yes, but only short conversations", "No, the weights and overhead take all of it", "Only with a faster interconnect"]
answer: 2
why: 70.6 billion x 2 bytes is 141 GB. Keeping a tenth free leaves 144 GB, and a few gigabytes of working space finish it off.
```

## Three lines of arithmetic

The [fit lab](/labs/model-fit) uses exactly this, with the same assumptions.

```
usable   = GPU memory x number of GPUs x 0.9
weights  = parameters (billions) x bits / 8          in GB
left     = usable - weights - 1.5 GB x number of GPUs
```

The 0.9 and the 1.5 GB of overhead are working estimates, not laws. Measure yours once the server runs.

## The cache

A language model reads and writes **tokens**, pieces of words. To produce the next token it needs, for every earlier token, two small vectors per layer called keys and values. It stores them and does not recompute them. That store is the **KV cache**.

```
bytes per token = 2 (keys, values) x layers x KV heads x head size x bytes per number
```

A "head" is one of several parallel views the model takes of the text. Many current models share key and value heads between several query heads (grouped-query attention), so read `num_key_value_heads` in the model's `config.json`, not the number of attention heads. Some newer designs use other layouts, so check before trusting the formula.

| Shape | Per token (16-bit) | A conversation of 8,000 tokens |
|---|---|---|
| 8 billion: 32 layers, 8 heads of 128 | 131 KB | 1.05 GB |
| 70 billion: 80 layers, 8 heads of 128 | 328 KB | 2.62 GB |

"Conversation" means everything held for one active request: system prompt, history, pasted documents and the answer so far.

## Two worked cases

**8 billion on one 24 GB card.** Usable 21.6 GB. Weights 16 GB, overhead 1.5, left 4.1 GB: **3** conversations of 8,000 tokens. With 8-bit weights, left is 12.1 GB: **11**. With 4-bit, 16.1 GB: **15**.

**70 billion, 8-bit, on two 80 GB cards.** Usable 144, weights 70.6, overhead 3, left 70.4 GB. That is about 215,000 tokens, or **26** conversations of 8,000, or **6** of 32,000.

The same model, the same hardware, and a fourfold difference in users decided by how long they talk.

## What the sum gives you

It is a floor for planning, on the assumption that every conversation reaches that length. Engines allocate the cache in small blocks as tokens arrive, so real capacity is higher when most requests are short. Since vLLM 0.34 the engine also sizes the cache from the memory that is free after it has warmed up, and it prints the result at startup. Read that line. It is the true number.

Concurrency is what you then compare with demand. By Little's law, 2 requests a second that each take 10 seconds means 20 in progress. If your sum says 11, the other 9 wait.

```size
small: Take the smallest model that passes your own test questions, in 8 or 4 bits, and cap the context. One card or a laptop.
medium: Size for the peak number of requests in progress at your real prompt lengths, plus a quarter. Set a maximum context per use case instead of the model's maximum.
large: Size from the measured distribution of prompt and answer lengths, per tenant. Keep long-document traffic in its own pool so it cannot crowd out chat.
```

## Where it bites

When the cache is full, vLLM pauses a running request, throws its cache away and recomputes it later. It calls this preemption. Nothing fails; latency jumps. Alert on it ([metrics that matter](/learn/model-serving/metrics-that-matter)).

The other trap is the advertised context. A model that accepts 128,000 tokens does not fit 128,000 tokens for many users. At 70 billion scale, one such request holds about 42 GB.

The levers, in order: cap prompt and answer length, use fewer bits for the weights, store the cache in 8 bits (`--kv-cache-dtype fp8`, then check quality), and only then add GPUs.

## When to ignore it

For a model on your own laptop with one user, try it and see. For a hosted API the provider does this sum, and your side of it is the price of long prompts. And for classical models, the weights are often megabytes; there is no cache and nothing to size.
