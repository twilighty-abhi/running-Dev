---
title: Fewer bits are usually free enough, and you only know after testing your own task
summary: Choose FP8, INT8 or INT4 from your load pattern and hardware, and gate it with your own examples.
level: design
minutes: 8
verified: 2026-12-31
terms: [quantisation, FP8, INT8, INT4, GPTQ, AWQ]
models: [numbers-before-opinions, undo-first]
check:
  - q: You serve large batches all day on recent data centre GPUs. Which format does the large Llama 3.1 study favour?
    options: ["4-bit weights with 16-bit activations", "8-bit weights and activations", "The original 16-bit only", "Whichever file is smallest"]
    answer: 1
    why: In asynchronous, batched serving the 8-bit formats gave the most throughput. 4-bit weight-only won for one-at-a-time requests.
  - q: A 4-bit model scores the same as the original on a public benchmark. What is still unknown?
    options: ["Its file size", "How it does on your tasks, in your languages and formats", "Whether it loads", "Whether its licence allows commercial use"]
    answer: 1
    why: An average over public questions can hide a clear drop on one task, and yours may be that task.
  - q: Smaller models under 4-bit quantisation, compared with larger ones, tend to
    options: ["lose less", "lose more", "lose exactly the same", "gain accuracy"]
    answer: 1
    why: In the study the smallest reasoning model recovered about 93.5% of its score at INT4, well below the larger ones.
sources:
  - title: "How Well Do Quantized LLMs Perform? (arXiv 2411.02355)"
    url: https://arxiv.org/html/2411.02355
    note: Over 500,000 evaluations on Llama 3.1 and others, accuracy and latency by format
  - title: "vLLM: Quantization"
    url: https://github.com/vllm-project/vllm/tree/v0.36.0/docs/features/quantization
    note: Supported formats and tools
  - title: "vLLM: Quantized KV cache"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/quantization/quantized_kvcache.md
    note: 8-bit cache and calibration
---
**Quantisation** stores a model's numbers in fewer bits. A 70 billion parameter model is about 141 GB at 16 bits, 71 GB at 8 and 35 GB at 4. That can be the difference between two GPUs and one, so the question is what you pay.

```predict
q: A study ran over 500,000 evaluations on quantised Llama 3.1 models. What did it find for 8-bit floating point (FP8)?
options: ["A loss of about 10 points", "Effectively no loss at any model size", "It only worked on small models", "It made answers slower"]
answer: 1
why: FP8 was effectively lossless. Well tuned integer 8-bit lost about 1 to 3%.
```

## The options

The names say bits for weights (W) and for activations (A), the intermediate results.

| Format | Accuracy in that study | Suits |
|---|---|---|
| FP8 weights and activations | Effectively lossless | High throughput serving on GPUs with FP8 |
| INT8 weights and activations | About 1 to 3% lower | Older GPUs |
| INT4 weights, 16-bit activations (GPTQ, AWQ) | Better than expected, rivals 8-bit on average; small models lose more | One request at a time, or fitting a larger model |

GPTQ and AWQ are two methods for choosing the 4-bit values. Both use a small set of example text to decide, so the examples matter.

## Speed depends on how you serve

In the study, 4-bit weights with 16-bit activations gave the best latency when requests arrived one at a time: on their A6000 cards, about 2.4 times faster than 16-bit for the 8 billion model, against 1.5 times for INT8. Under heavy batched load the 8-bit formats processed more. So ask which you are: one developer's code completion, or a queue of thousands.

These are their models and hardware. Newer formats and kernels appear every few releases. Treat the pattern as a starting guess.

## The other cache

The KV cache can be quantised too, separately from the weights. In vLLM, `--kv-cache-dtype fp8` roughly halves cache memory, which doubles the room for conversations. It is a second change with its own risk, so test it on its own, on long contexts.

## Gate it like a release

1. Collect 100 to 300 real examples with a way to mark each answer.
2. Run the original. Save the score and the answers.
3. Run the quantised file, on the engine and GPU you will use.
4. Compare per task, not only the total. Read the cases that changed.
5. Keep the original ready to switch back to.

Record the exact artefact by its hash. "The 8-bit one" is not a version. [Evals as gates](/learn/model-serving/evals-as-gates) puts this in the pipeline.

```size
small: Use a published 4-bit or 8-bit file from the model's own publisher or a source you trust, and try your ten hardest questions.
medium: Start at FP8 or INT8 on the server. Go to 4-bit only if it saves a GPU, with a scored test set.
large: Quantise in your own pipeline with your own calibration data, evaluate per task and per language, and sign the output.
```

## Where it bites

The loss is uneven. Arithmetic, rare languages, long structured output and tool calls can degrade while chat looks unchanged. An average hides it.

A file of the same name from two publishers can use different methods and give different answers. And a kernel that is fast on one GPU generation may be missing on another, so a format choice can tie you to hardware.

## When to skip it

If the model already fits with room for your peak and meets the latency target, leave the bits alone. If answers carry real consequences and you cannot yet score them, build the scoring first. On a hosted API you do not choose, but you should ask: providers may serve the same model name at different precisions.
