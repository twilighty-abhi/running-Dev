---
title: Sharing a GPU divides the bill, and usually not the failures
summary: Choose between time-slicing, MPS, MIG and one bigger batch by the isolation your tenants need.
level: design
minutes: 8
verified: 2026-12-31
applies: NVIDIA GPU Operator 26.7
terms: [time-slicing, MPS, MIG, fault isolation, multi-tenant]
models: [blast-radius]
check:
  - q: Two teams share a card by time-slicing. One job allocates all the memory. What happens to the other?
    options: ["It keeps its half", "It can fail to allocate memory or crash", "It moves to the CPU", "The driver caps the first job"]
    answer: 1
    why: Time-slicing has no memory isolation. The card is one pool.
  - q: You must give two customers' workloads hardware isolation on one GPU. Which option?
    options: ["Time-slicing", "MPS", "MIG on a card that supports it", "Two Kubernetes namespaces"]
    answer: 2
    why: MIG partitions memory paths and compute in hardware. Namespaces do not touch the GPU.
  - q: One team serves 20 small fine-tuned variants of the same base model. What packs best?
    options: ["20 time-sliced copies of the server", "One engine with the base model and small adapters", "20 MIG slices", "20 GPUs"]
    answer: 1
    why: Adapters share one copy of the base weights. Separate copies would load it 20 times.
sources:
  - title: "GPU Operator: GPU sharing"
    url: https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/gpu-sharing.html
    note: Time-slicing configuration and the lack of isolation
  - title: "NVIDIA MIG user guide"
    url: https://docs.nvidia.com/datacenter/tesla/mig-user-guide/latest/introduction.html
    note: Up to seven instances with separate memory paths and fault isolation
  - title: "NVIDIA Multi-Process Service"
    url: https://docs.nvidia.com/deploy/mps/index.html
    note: What MPS is for
  - title: "vLLM: LoRA adapters"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/lora.md
    note: Serving adapters on one base model, and the warning on runtime loading
---
An expensive card running a small model at 8% load invites the obvious fix. The fix works, as long as you know which of three very different things "sharing" means.

```predict
q: You configure time-slicing with 4 replicas on a 24 GB card. How much memory is each of the 4 pods guaranteed?
options: ["6 GB", "24 GB", "None", "12 GB"]
answer: 2
why: Time-slicing advertises the same card four times. No memory is reserved for anyone.
```

## Three mechanisms

| Method | How it shares | Memory and fault isolation | Use for |
|---|---|---|---|
| Time-slicing | Processes take turns on the whole card | None | Notebooks, development, trusted light jobs |
| MPS (Multi-Process Service) | Cooperating processes run on the GPU at once | Much weaker than hardware partitions; treat as shared | Several small jobs from one team |
| MIG (Multi-Instance GPU) | The card is cut into up to seven instances | Hardware: separate memory paths and fault isolation | Tenants who must not affect each other |

MIG needs a data centre card from the Ampere generation or later that supports it, and offers fixed shapes. Changing the layout disturbs what runs on the card.

With the GPU Operator, time-slicing is a ConfigMap:

```yaml
version: v1
sharing:
  timeSlicing:
    failRequestsGreaterThanOne: true
    resources:
      - name: nvidia.com/gpu
        replicas: 4
```

`failRequestsGreaterThanOne` rejects a pod that asks for two replicas, which would not give it twice the card. Time-sliced nodes get `-SHARED` added to the product label, so you can keep production off them with a selector.

## Language models often want one tenant, not slices

Cut a card in four and each slice gets a quarter of the memory for weights and cache. A language model server is already good at sharing: it batches many users into one copy of the weights. Four small servers each holding their own copy waste memory and batch poorly.

So before slicing, try:

- **One server, many users,** with limits per tenant at the gateway.
- **One base model, many LoRA adapters.** An adapter is a small set of extra weights that specialises a model, chosen per request. vLLM's docs warn against loading adapters at runtime outside a trusted, isolated setup.

Slicing suits small models with light traffic: embeddings, rerankers, classifiers.

```size
small: Do not share. Run the two small things in one process, or take turns by schedule.
medium: Time-slicing for development nodes, whole GPUs for production, adapters for variants of one model.
large: MIG pools for isolated small workloads, shared engines with quotas for language models, and separate nodes for tenants who do not trust each other.
```

## Where it bites

A shared card means shared crashes. One process can trigger a fault that takes every process on the GPU with it, except across MIG instances.

Neighbours also make latency. Two time-sliced jobs that are each fine alone can both miss their targets together, and the utilisation graph looks healthy.

None of these is a security boundary for hostile tenants by itself. They share a host, a driver and a container toolkit, and the toolkit has had an escape to the host (CVE-2025-23266). Separate untrusted customers by node.

## When to skip it

If the GPU bill is small next to the hour you would spend debugging a noisy neighbour, give each service its own card. If nothing needs a GPU most of the day, rent one when it does, or run the small model on CPUs and compare the latency honestly.
