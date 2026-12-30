---
title: Each step from one GPU box to a fleet should be forced by a pain you can name
summary: Grow a model serving system in stages, with the trigger and the new failure for each.
level: design
minutes: 10
verified: 2026-12-31
applies: vLLM 0.36, Kubernetes 1.38
terms: [growth path, N+1, reserved capacity, overflow, cell]
models: [smallest-version, find-the-constraint]
check:
  - q: One GPU server is enough for your load, but an upgrade means ten minutes of outage that users notice. What is the next step?
    options: ["A platform across several regions", "A second replica, or an API fallback for the gap", "Disaggregated serving", "A bigger GPU"]
    answer: 1
    why: The pain is availability, so buy availability. Nothing else on the list addresses it.
  - q: What should exist before you add a second model team to a shared GPU pool?
    options: ["Quotas and priorities", "A third region", "A custom engine", "A service mesh"]
    answer: 0
    why: Without quotas the first job to ask takes the cards, and serving can be starved by a training run.
  - q: Which part of a one-box setup is hardest to add after an incident?
    options: ["A second GPU", "Knowing which model, prompt and settings produced a given answer", "A faster disk", "A dashboard that shows GPU temperature"]
    answer: 1
    why: Versions not recorded at the time cannot be recovered later.
sources:
  - title: "vLLM production stack"
    url: https://github.com/vllm-project/production-stack
    note: A Helm based router and observability around vLLM
  - title: "Kueue"
    url: https://github.com/kubernetes-sigs/kueue
    note: Quotas, fair sharing and all-or-nothing admission
  - title: "llm-d 1.0"
    url: https://llm-d.ai/blog/llm-d-v1.0-state-of-the-art-inference-ready-for-day-2
    note: Routing, flow control by tenant and priority
  - title: "vLLM: Security"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/usage/security.md
    note: What to keep off the network from the first day
---
The common mistake is to build stage five first: a cluster, a serving platform and a router, for a model that twelve people use.

```predict
q: A single vLLM server handles your peak at half its capacity. Which work pays most this month?
options: ["Installing Kubernetes", "Limits, metrics and a tested rebuild of the box", "Prefill and decode disaggregation", "A second region"]
answer: 1
why: The likely failures are one huge request, a silent problem and a dead machine. None of them needs a cluster.
```

## The stages

**0. A hosted API.** No GPUs. Keep the calls behind one module, pin model versions, keep a test set. Leave when a rule, a price worked out from real traffic or a missing model forces it.

**1. One GPU box.** vLLM in a container, a reverse proxy with authentication, no public engine port, pinned model revision, context and queue limits, the four [serving metrics](/learn/model-serving/metrics-that-matter), and a script that rebuilds the box from nothing. New failure: the box. [The home lab version](/learn/home-lab/gpu-lab) is the same thing smaller.

**2. Two replicas.** Forced by downtime during upgrades or failures. A load balancer, rolling changes one replica at a time, weights cached locally. New cost: an idle spare.

**3. A GPU node pool.** Forced by several models or uneven load. Kubernetes with the GPU operator, queue-based scaling, a gateway with per-team keys, evals in the pipeline. New failures: scheduling, drivers, cold starts.

**4. A platform.** Forced by several teams. A serving resource people fill in without knowing the engine, Kueue quotas and priorities, prefix-aware routing if traffic shares prefixes, adapters for variants. New cost: a team that owns it.

**5. A fleet.** Forced by region, residency or blast radius. Several clusters, each a **cell** that can fail alone, reserved capacity for the base, overflow to another region or an API, quality checks per hardware type.

## What to get right at stage one

These are cheap now and expensive later:

- A stable API in front, so that engines can change behind it.
- A version on every response.
- Token counts in every log line.
- Models fetched from storage you control.
- A test set that decides whether a change ships.

## Capacity at each stage

The sum is the same everywhere: peak tokens in progress against cache capacity ([will it fit](/learn/model-serving/will-it-fit)), plus one spare unit. **N+1** means the peak still fits with one replica gone. Past a few machines, add the lead time to get more GPUs, which may be weeks, not minutes.

```size
small: Stage 0, or stage 1 if a rule requires it.
medium: Stage 1 or 2, with an API as the fallback. Stage 3 only when several models make hand management painful.
large: Stages 3 to 5, added one at a time, each with an owner and a measured reason.
```

## Where it goes wrong

Capacity assumptions fail first. A new feature that pastes documents multiplies tokens with no change in users.

Fallbacks rot. The overflow API from stage 2 has an old prompt and an expired key unless something calls it every day.

Stages do not come with skills attached. A two person team running stage 4 will spend its time on the platform and none on the model.

## When to ignore the order

Regulation can start you in your own data centre with two regions from the first day. A managed endpoint can take you to stage 3's reliability without its work. And batch-only use can stay a nightly job on a rented card for years, which is a finished design, not an early one. The [serve a model capstone](/capstones/serve-a-model) is stage 1 in a weekend.
