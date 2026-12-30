---
title: The model is one stage of a prediction, and often not the slow one
summary: Break a prediction into stages, pick a model format on purpose, and set batching from the latency you can afford.
level: operate
minutes: 8
verified: 2026-12-31
terms: [inference, model server, dynamic batching, ONNX, safetensors, GGUF]
models: [follow-one-request, find-the-constraint]
check:
  - q: A fraud model answers in 4 ms on the GPU. The service's p95 is 180 ms. Where do you look first?
    options: ["Whether a faster GPU would cut those 4 ms", "The time spent before and after the model, stage by stage", "A smaller model", "A larger batch size"]
    answer: 1
    why: The model is 4 ms of 180. Feature lookups, parsing, queueing and network are the other 176, and only a per-stage timing says which.
  - q: You raise the maximum batch delay from 1 ms to 50 ms on a lightly used service. What happens?
    options: ["Latency rises by up to 50 ms and throughput hardly changes", "Latency falls because batches are fuller", "Throughput rises fifty times", "Nothing, the delay only applies to large models"]
    answer: 0
    why: With little traffic no batch fills, so requests wait out the delay and run nearly alone. Waiting pays only when other requests arrive during the wait.
  - q: A colleague downloads a model as a pickle file from a public page. What is the concern?
    options: ["Pickle files are slow to load", "Loading it can run any code the author put in it", "It only works on one GPU type", "It cannot be versioned"]
    answer: 1
    why: Python's own documentation says unpickling can execute arbitrary code. Treat such a file as a program, not as data.
sources:
  - title: "Triton Inference Server: Batchers"
    url: https://github.com/triton-inference-server/server/blob/main/docs/user_guide/batcher.md
    note: Dynamic batching, preferred batch sizes and the maximum queue delay
  - title: "Python documentation: pickle"
    url: https://docs.python.org/3/library/pickle.html
    note: Unpickling can execute arbitrary code
  - title: "Safetensors documentation"
    url: https://huggingface.co/docs/safetensors/index
    note: A tensor format meant as a safe alternative to pickle
  - title: "ggml: GGUF specification"
    url: https://github.com/ggml-org/ggml/blob/master/docs/gguf.md
    note: Single file with weights and metadata
  - title: "ONNX"
    url: https://onnx.ai/
    note: Open format with a common set of operators
---
"The model takes 4 milliseconds" is the sentence that starts most serving projects, and it describes one stage of about eight. The user waits for all of them.

A **model** here is a file of numbers (the weights) plus the code that does arithmetic with them. **Inference** is running it on new input to get an answer. Serving is everything around that: an API, a queue, and the work before and after.

```predict
q: An image classifier runs a JPEG through the GPU in 3 ms. Decoding and resizing the JPEG takes 25 ms on one CPU core. You double the GPU speed. What happens to latency?
options: ["It halves", "It drops by about 1.5 ms out of 28", "It drops by about a third", "Nothing changes at all"]
answer: 1
why: Only the 3 ms stage gets faster. The decode is on the CPU and stays at 25 ms. The same applies to feature lookups and to splitting text into tokens.
```

## The stages

1. Authentication and limits.
2. Pre-processing: validate, fetch features (the values the model needs about this user or item), turn text into tokens (the word pieces a language model reads), decode images.
3. Queue.
4. Batch formation.
5. The forward pass: the arithmetic on the CPU or GPU. A language model does this once per generated token.
6. Post-processing: scores into decisions, tokens back into text, business rules.
7. Response, and a log record with the model version.

Time each one separately from the first day. A single latency number cannot tell you whether to buy a GPU or add a cache.

## The file you load

| Format | What it is | Watch out |
|---|---|---|
| safetensors | Tensors only, made as a safe alternative to pickle | The server must already know the model's architecture |
| GGUF | One file with weights and metadata, used by llama.cpp and tools built on it | Parsers are code that reads untrusted input, so patch them |
| ONNX | An open format with a shared set of operators, portable between runtimes | An operator your runtime lacks fails at export or load |
| Pickle-based (`.pkl`, many `.pt` and `.bin` files) | Python objects | Loading can execute code |

Choose safetensors for large language models, ONNX when a classical model must move between frameworks, GGUF for laptops and CPU boxes. Refuse pickle from anyone you would not give a shell. [Securing model systems](/learn/model-serving/securing-model-systems) returns to this.

## Batching trades waiting for throughput

A GPU does the same operation on many inputs at once, so eight requests together take far less than eight times as long. **Dynamic batching** exploits that: the server holds a request for a short time, gathers what else arrives, and runs them as one. Triton's two main settings are the preferred batch size and `max_queue_delay_microseconds`.

Work it out before you tune. At 20 requests a second, a 5 ms window catches on average 0.1 other requests: you added latency and got nothing. At 2,000 a second the same window catches about 10.

Language models cannot batch like this, because one answer is 5 tokens and the next is 2,000. They let requests join and leave the batch at every step. [Inside an LLM server](/learn/model-serving/inside-an-llm-server) covers it.

## Latency, throughput and how many are inside

Little's law: requests in the system = arrival rate x time each one spends there. A classifier at 200 requests a second and 30 ms holds 6 requests. An assistant at 10 requests a second whose answers stream for 10 seconds holds 100, and each of those 100 occupies GPU memory the whole time. That is why serving language models is a memory problem first. Try the [queueing lab](/labs/queueing) to see what happens to waiting as the server gets busy.

```size
small: Call the model from your application process or one small HTTP service. Log the model version and the latency of each stage. No batching.
medium: A separate model service with its own deploys and limits, on CPU if the latency allows it. Turn on dynamic batching only after a load test shows a gain.
large: A model server or serving platform, pre-processing scaled on CPU apart from the model on GPU, and per-stage latency objectives.
```

## Where it goes wrong

Pre-processing drifts. The training code rounds one way, the serving code another, and the model receives input it has never seen while every request succeeds. Share the code where you can, and see [training and serving skew](/learn/mlops/training-serving-skew).

The load test uses one short input. Real inputs vary in size, and the large ones decide the tail.

## When to skip it

If the model is a small tree model that runs in microseconds inside your application, none of this serving apparatus earns its keep. Load the file, call the function, version it with the code. And if the answers are not needed while someone waits, compute them in a nightly job and store them; see [batch first](/learn/mlops/batch-first).
