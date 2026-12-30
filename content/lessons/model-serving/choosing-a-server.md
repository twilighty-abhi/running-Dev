---
title: Check that your model server is still alive before you compare its features
summary: Tell an engine from a server from a platform, and choose one with its maintenance and licence status in front of you.
level: design
minutes: 9
verified: 2026-12-31
applies: KServe 0.21, Ray 2.61, Triton 2.76
terms: [KServe, Triton, Ray Serve, BentoML, TorchServe, Seldon]
models: [smallest-version, one-way-door]
check:
  - q: A team wants to start a new service on TorchServe because a tutorial uses it. What do you tell them?
    options: ["Fine, it is the official PyTorch server, so it will be maintained", "Its repository is archived and it gets no security patches, so pick another", "Fine for GPUs but not CPUs", "Wait for version 1.0"]
    answer: 1
    why: The project says it is no longer maintained. A server that faces traffic and gets no fixes is a standing risk.
  - q: One scikit-learn model, one team, no Kubernetes. What is the sensible choice?
    options: ["KServe on a new cluster", "A small HTTP service that loads the model", "Triton with an ensemble", "Ray Serve with autoscaling"]
    answer: 1
    why: A platform pays for itself across many models and teams. One model needs one process, a health check and a version number.
  - q: You adopt a serving control plane that is free to download. What must you still check?
    options: ["Its logo", "Whether its licence allows your production use", "Whether it is written in Go", "How many stars it has"]
    answer: 1
    why: Seldon Core 2 is downloadable under the Business Source License, which does not allow ordinary production use without a commercial agreement.
sources:
  - title: "TorchServe documentation"
    url: https://docs.pytorch.org/serve/
    note: Notice that the project is no longer actively maintained
  - title: "Seldon Core licence file"
    url: https://github.com/SeldonIO/seldon-core/blob/v2/LICENSE
    note: Business Source License 1.1 and its additional use grant
  - title: "CNCF: KServe"
    url: https://www.cncf.io/projects/kserve/
    note: Incubating since September 2025
  - title: "KServe releases"
    url: https://github.com/kserve/kserve/releases
    note: Version 0.21.0, and 0.22 release candidates
  - title: "NVIDIA: Dynamo-Triton"
    url: https://developer.nvidia.com/dynamo-triton
    note: The new name of Triton Inference Server, and how Dynamo differs
  - title: "TensorFlow 2.22 announcement"
    url: https://developers.googleblog.com/whats-new-in-tensorflow-222/
    note: Focus on critical fixes and dependency updates
  - title: "Ray: Security"
    url: https://docs.ray.io/en/latest/ray-security/index.html
    note: Anyone who reaches the dashboard or client ports can run code
  - title: "InfoQ: Netflix LLM platform"
    url: https://www.infoq.com/news/2026/07/netflix-llm-platform/
    note: A secondary report of Netflix on mismatched Triton and vLLM versions, and pinning them together
---
Most comparisons of serving tools are feature tables. The first column should be "will anyone fix a security hole in it next year", because for some well-known names the answer is no.

Three words get mixed up. An **engine** runs the model fast on a device (vLLM, ONNX Runtime). A **model server** puts an API, batching and versions around an engine. A **serving platform**, or control plane, deploys and scales many servers on a cluster.

```predict
q: A widely used server's repository says it is archived. What does that mean for your running deployment?
options: ["It stops working", "It keeps working, and no one will fix what breaks or gets exploited", "The cloud provider takes over", "Nothing at all, because archived software is finished and stable"]
answer: 1
why: Nothing stops on the day. The cost arrives with the next vulnerability, the next Python version and the next model it cannot load.
```

## Status at the end of 2026

| Tool | What it is | State |
|---|---|---|
| KServe | Kubernetes platform for predictive and language models | CNCF incubating; 0.21 stable, 0.22 in release candidates |
| Ray Serve | Python services composed on a Ray cluster | Active; Ray 2.61 |
| Dynamo-Triton (formerly Triton) | One server, many backends, dynamic batching | Active; 2.76 |
| BentoML | Package model and code, deploy as a service | Active, Apache 2.0 |
| Seldon Core 2 | Inference pipelines on Kubernetes | Business Source License: not open source |
| TensorFlow Serving | Server for TensorFlow models | TensorFlow now focuses on critical fixes and dependencies |
| TorchServe | Former PyTorch server | Archived, no security patches |
| Text Generation Inference | Hugging Face's language model server | Archived in 2026; its authors point to vLLM, SGLang and llama.cpp |

Dynamo-Triton and NVIDIA Dynamo are different products despite the names. Dynamo coordinates language model engines across GPUs and nodes.

## Choose by what you have

- **One classical model, small team.** A small web service of your own, or BentoML or MLServer. Deploy it like any service.
- **Several frameworks on NVIDIA GPUs, tight latency.** Dynamo-Triton. Expect to learn its model repository and config files.
- **A pipeline of models with Python logic between them,** or Ray already runs your training. Ray Serve.
- **Many models and teams on Kubernetes,** wanting one declarative resource. KServe.
- **One language model.** vLLM or SGLang behind your normal load balancer, and no platform. See [choosing an engine](/learn/model-serving/choosing-an-engine).

A platform is a bet on a team to run it. KServe brings custom resources, controllers and upgrades. That is worth it when it replaces ten hand-built deployments, and a tax when it wraps one.

```size
small: One process with a health check, a pinned model version and a restart policy. No platform.
medium: A model server per model family behind your existing gateway and pipeline. Adopt a platform only if you keep writing the same manifests.
large: A serving platform owned by a named team, with a paved path for new models and a tested way off it.
```

## Where it bites

A server bundles engines at particular versions. Netflix reports, as summarised by InfoQ, that mismatched Triton and vLLM versions can stop a deployment from loading, so they test and pin the pair together. Do the same with any two layers.

Ray deserves a warning of its own. Its documentation says anyone who can reach the dashboard, Jobs or Client ports can run arbitrary code. Token authentication does not replace network isolation.

## Before you commit

Ask four questions: when was the last release, who pays the maintainers, what does the licence allow, and how would we leave? Keeping your callers on a common request format (the OpenAI-compatible API for language models) makes the last answer short.

## When to skip it

If a hosted API serves your model, you have no server to choose; go to [own GPU or API](/learn/model-serving/own-gpu-or-api). And if the current server works, is maintained and nobody is waiting on a missing feature, leave it alone. [Boring technology](/learn/judgement/boring-technology) applies to inference too.
