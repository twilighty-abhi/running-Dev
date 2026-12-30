---
title: Add replicas first, split the model only when it will not fit
summary: Choose between replicas, tensor parallel, multi-node and disaggregation, and route requests so caches get used.
level: expert
minutes: 11
verified: 2026-12-31
applies: vLLM 0.36, Gateway API Inference Extension v1, llm-d 1.x
terms: [tensor parallel, pipeline parallel, inference-aware routing, InferencePool, disaggregation, LeaderWorkerSet]
models: [smallest-version, blast-radius]
check:
  - q: A model fits one GPU with room to spare. You have four GPUs and want more requests served. What do you do?
    options: ["Tensor parallel across four", "Run four replicas", "Disaggregate prefill and decode", "One replica per node pair"]
    answer: 1
    why: Replicas add capacity with no communication between GPUs, and one failure takes a quarter, not everything.
  - q: Round-robin across 6 replicas gives a low prefix cache hit rate for chat. Why?
    options: ["Round-robin balancing switches the prefix cache off on each replica", "A conversation's next turn usually lands on a replica that does not hold its earlier tokens", "Six is too many replicas", "Chat prompts are too different to be cached at all"]
    answer: 1
    why: The blocks live on one replica. The router has to know where.
  - q: What does vLLM's documentation say disaggregated prefill does not improve?
    options: ["Control of time to first token", "Control of tail latency between tokens", "Throughput", "Separate parallelism per phase"]
    answer: 2
    why: It separates two jobs for more predictable latency. Do not expect more tokens per GPU from vLLM's version by itself.
sources:
  - title: "vLLM: Parallelism and scaling"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/serving/parallelism_scaling.md
    note: When to use tensor, pipeline and multi-node
  - title: "vLLM: Disaggregated prefilling"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/disagg_prefill.md
    note: Experimental status, what it controls, no throughput gain
  - title: "Gateway API Inference Extension: InferencePool"
    url: https://gateway-api-inference-extension.sigs.k8s.io/api-types/inferencepool/
    note: InferencePool is GA; the endpoint picker and failure mode
  - title: "Gateway API Inference Extension README"
    url: https://github.com/kubernetes-sigs/gateway-api-inference-extension
    note: The endpoint picker moved to llm-d
  - title: "llm-d 1.0"
    url: https://llm-d.ai/blog/llm-d-v1.0-state-of-the-art-inference-ready-for-day-2
    note: Routing, flow control and reported results
  - title: "DistServe (OSDI 2024)"
    url: https://www.usenix.org/conference/osdi24/presentation/zhong-yinmin
    note: Disaggregation results under latency targets
  - title: "LeaderWorkerSet"
    url: https://github.com/kubernetes-sigs/lws
    note: A group of pods as one unit of replication
---
Every step from one GPU to many adds a network between parts of one answer, or a decision about where an answer should happen. Take the steps in order.

```predict
q: A model needs about 100 GB. You have nodes with two 80 GB GPUs each. What is the right first layout?
options: ["Split across two nodes", "Split across the two GPUs of one node", "Two replicas, one per GPU", "Disaggregated prefill and decode"]
answer: 1
why: It does not fit one GPU, so replicas per GPU are out. It fits one node, so no traffic needs to cross the network.
```

## Splitting a model

| Layout | What is split | When |
|---|---|---|
| Replicas | Nothing | It fits one GPU. Always prefer this |
| Tensor parallel | Each layer, across GPUs in a node | Too big for one GPU; needs fast links |
| Pipeline parallel | Layers into stages | Uneven GPU counts, or slower links |
| Multi-node | Both, across machines | Too big for one node |

In vLLM that is `--tensor-parallel-size 4`. A split group fails as one: lose a GPU and the whole replica is gone, then reloads together. On Kubernetes, **LeaderWorkerSet** treats a leader and its workers as one replica that is created and rolled together. Put inter-node traffic on an isolated network, because vLLM's is unauthenticated and unencrypted by default.

## Routing is a caching decision

Requests differ enormously in cost, and a replica may already hold a request's prefix. A load balancer counting connections knows neither.

**Inference-aware routing** picks a replica using queue length, cache use and prefix locality. In the Gateway API Inference Extension, an `InferencePool` (a stable v1 resource) stands where a Service would, and the gateway asks an **endpoint picker** which pod to use. The full picker now lives in llm-d, a CNCF sandbox project.

```scene
caption: The gateway asks the picker, which sends each request to the replica that already holds its prefix.
nodes:
  users: { k: people, at: [0.5, 7], n: Requests }
  gw: { k: lb, at: [4, 7], n: Gateway }
  epp: { k: control, at: [7, 1.5], n: Endpoint picker }
  a: { k: gpu, at: [11.5, 4], n: Replica A, sub: holds the prefix }
  b: { k: gpu, at: [11.5, 11], n: Replica B }
links: [[users, gw], [gw, epp, dash], [gw, a], [gw, b, idle]]
```

Set the pool's `failureMode` on purpose: `FailOpen` lets the gateway choose a pod itself when the picker is down, `FailClose` rejects requests.

The gains can be large. llm-d reports Google's Vertex AI doubling its prefix cache hit rate from 35% to 70%. That is a vendor's figure for its own traffic. Yours depends on how much your requests share.

## Splitting prefill from decode

Run reading and generating on separate GPUs and ship the cache between them. DistServe reported serving 7.4 times more requests within its latency targets than the systems it compared against. vLLM's own version is marked experimental and says it does not improve throughput; it controls tail latency. It costs a fast interconnect, two pools to size and a ratio that drifts with traffic. Try chunked prefill and better routing first.

```size
small: One server. None of this.
medium: Two or more identical replicas behind a normal load balancer, with sticky routing by conversation if turns share long history.
large: Prefix and load aware routing, a picker with a standby, separate pools by request shape, and disaggregation only where a measured latency target needs it.
```

## Where it bites

Cache-aware routing fights load balancing. Send everyone with the popular prefix to one replica and it becomes the hot spot. Good routers weigh both; check that yours does, and watch the per-replica queue.

A multi-node replica also needs every node at once. Without all-or-nothing scheduling two half-placed groups can hold all the GPUs and neither starts.

## When to skip it

If prompts share nothing, such as one-off documents, prefix routing has nothing to find. If two replicas cope, a new gateway layer is more to run than it saves.
