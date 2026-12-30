---
title: A model replica arrives minutes after you need it, so scale early and on the queue
summary: Pick a scaling signal, add up your cold start, and decide whether scale to zero is affordable.
level: design
minutes: 11
verified: 2026-12-31
applies: Kubernetes 1.38, KEDA 2.x, vLLM 0.36
terms: [cold start, scale to zero, warm pool, model streaming, startup probe]
models: [queues-explode, static-stability]
check:
  - q: An autoscaler targets 80% GPU memory use on a vLLM deployment. Traffic drops to zero overnight. What happens?
    options: ["It scales down smoothly as memory is freed", "It stays large, because the engine keeps the memory it claimed", "It scales to zero", "It scales up"]
    answer: 1
    why: Memory is allocated at startup and held. It cannot signal that load fell.
  - q: Weights are 70 GB and arrive at 1 GB/s. You make the download five times faster. How much of the load time do you save?
    options: ["About 14 s", "About 56 s", "About 70 s", "Nothing"]
    answer: 1
    why: 70 s becomes 14 s. Every other stage of the cold start is unchanged.
  - q: New vLLM pods restart again and again and never become ready. The model takes six minutes to load. What is wrong?
    options: ["Too few replicas", "A liveness probe is killing the container while it loads", "The queue metric is missing", "The service in front of them has no address"]
    answer: 1
    why: Without a startup probe long enough for loading, the kubelet restarts the process before it can finish.
sources:
  - title: "GKE: Best practices for autoscaling inference"
    url: https://docs.cloud.google.com/kubernetes-engine/docs/best-practices/machine-learning/inference/autoscaling
    note: Queue size and batch size as signals; why not utilisation or memory
  - title: "KEDA: Scaling deployments"
    url: https://keda.sh/docs/latest/concepts/scaling-deployments/
    note: Activation from zero and scaling between 1 and N
  - title: "Kubernetes: Horizontal Pod Autoscaling"
    url: https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/
    note: Tolerance and stabilisation window
  - title: "vLLM: Run:ai Model Streamer"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/models/extensions/runai_model_streamer.md
    note: Concurrent streaming of weights from disk or object storage
  - title: "vLLM: Preload"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/features/preload.md
    note: Keeping weights in GPU memory across engine restarts
  - title: "vLLM: Kubernetes deployment"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/deployment/k8s.md
    note: Probes and shared memory
---
A web server replica is ready in seconds. A model replica may need a machine, a driver, a large image and tens of gigabytes of weights before its first token. An autoscaler that reacts when users are already waiting has reacted too late.

```predict
q: Demand doubles at 09:00. A new replica needs a new node and takes 9 minutes. You scale on queue length. What do users see from 09:00 to 09:09?
options: ["Nothing unusual", "Longer waits or refusals, until the replica is ready", "Faster answers", "A smaller model automatically"]
answer: 1
why: Autoscaling only shortens the bad period. Something else, spare capacity or limits, has to carry it.
```

## The signal

**Scale on work waiting.** GKE's guidance is queue size by default, or the number of requests running when you need lower latency. In vLLM these are `vllm:num_requests_waiting` and `vllm:num_requests_running`. Utilisation says "busy" at any load, and memory never falls.

Start with a waiting target of a few requests per replica and raise it while latency stays acceptable. With KEDA (an event-driven autoscaler that feeds the normal one):

```yaml
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: assistant
spec:
  scaleTargetRef:
    name: assistant
  minReplicaCount: 1
  maxReplicaCount: 4
  triggers:
    - type: prometheus
      metadata:
        serverAddress: http://prometheus.monitoring:9090
        query: sum(vllm:num_requests_waiting{model_name="assistant"})
        threshold: "4"
```

Set a maximum you can pay for, and scale down slowly. A removed replica is expensive to get back.

## The cold start, added up

| Stage | What shortens it |
|---|---|
| Find or create a GPU node | Keep a warm spare node; reserve capacity |
| Driver and device plugin | Baked node image |
| Pull the engine image, often many gigabytes | Pre-pull, registry nearby |
| Download weights | Keep them on local disk or a shared volume |
| Load weights into the GPU | Fast disk, concurrent streaming (`--load-format runai_streamer`) |
| Engine startup and warm-up | Pinned versions, saved compile caches |

Do the division: 70 GB at 1 GB/s is 70 seconds, at 5 GB/s is 14. Time each stage once and fix the largest. The [cold start story](/stories/a-model-cold-start) walks through them.

For restarts on the same machine, vLLM's preload daemon keeps the weights in GPU memory so a new engine attaches to them.

## Probes

Give a startup probe enough time for the worst load you have measured, so that liveness does not begin early. Readiness should pass only when the engine can generate; vLLM offers `/health_generate` for that, while `/health` only says the processes are alive. Do not use the generating check for liveness.

## Scale to zero

Plain autoscaling keeps at least one replica, and at zero there is no pod to report a queue. KEDA can go from zero to one, provided something counts requests outside the pod (a gateway metric or a message queue) and holds them meanwhile. It suits batch work, development and rarely used internal models. A person at a chat box will not wait six minutes.

```size
small: One replica, always on, or a hosted API billed per token. No autoscaling.
medium: Two replicas for availability, queue-based scaling up to a fixed maximum, weights cached on the nodes, a queue limit that refuses the rest.
large: A warm buffer sized from how fast demand rises and how long a replica takes, scheduled scaling for known peaks, reserved capacity underneath.
```

## Where it bites

The buffer is a sum: demand growth per minute x cold start minutes. If traffic rises by one replica's worth every 3 minutes and a replica takes 9, you need 3 spare or a limit.

GPUs may simply be unavailable when you ask. A scale-up that stays Pending should page someone.

## When to skip it

If the load is steady, set the replica count and go home. If the peak is predictable, a schedule beats a signal. If the queue can wait, as with overnight document processing, size for the average and let it drain.
