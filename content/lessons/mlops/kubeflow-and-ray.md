---
title: Install the Kubeflow piece you need, and queue GPU jobs before they deadlock
summary: Know the state of Kubeflow, Ray and Kueue at the end of 2026, and stop two training jobs from holding half the cluster each.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubeflow 26.10, Trainer 2.4, Kubernetes 1.37, Ray 2.61, KubeRay 1.8, Kueue 0.21
terms: [Kubeflow, Ray, KubeRay, Kueue, gang scheduling, TrainJob, Katib]
models: [smallest-version, count-the-pagers, find-the-constraint]
check:
  - q: Six GPUs. Two jobs each need four workers to start. The scheduler places pods one at a time and gives each job three. What happens?
    options: ["Both run slower", "Both wait forever while holding GPUs", "The newer job is cancelled", "Kubernetes adds a node"]
    answer: 1
    why: Neither has its four, and neither lets go. All-or-nothing admission prevents it.
  - q: A tutorial creates a `PyTorchJob` on Kubeflow. What is the current equivalent?
    options: ["A Deployment with several replicas", "A TrainJob that refers to a runtime", "A Katib Experiment with one trial", "A CronJob"]
    answer: 1
    why: Trainer v2 replaced the per-framework resources with TrainJob plus a runtime that the platform team owns.
  - q: You want quotas so that two teams share a GPU pool and borrow from each other. Which tool is made for that?
    options: ["Kueue", "cert-manager", "A HorizontalPodAutoscaler", "Kubeflow Pipelines"]
    answer: 0
    why: Kueue decides when a job is admitted, against quotas, and leaves placing pods to the scheduler.
sources:
  - title: "Kubeflow Community Distribution 26.10 release announcement"
    url: https://blog.kubeflow.org/kubeflow-26.10-release/
    note: Component versions, Katib deprecation, planned removals in 27.03, supported Kubernetes versions
  - title: "CNCF: Kubeflow"
    url: https://www.cncf.io/projects/kubeflow/
    note: Graduated on 24 July 2026
  - title: "Kubeflow Trainer: Migrating to v2"
    url: https://www.kubeflow.org/docs/components/trainer/operator-guides/migration/
    note: TrainJob and runtimes replacing PyTorchJob, TFJob and MPIJob
  - title: "Kubernetes blog: v1.37, advancing workload-aware scheduling"
    url: https://kubernetes.io/blog/2026/09/08/kubernetes-v1-37-advancing-workload-aware-scheduling/
    note: Workload and PodGroup APIs and gang scheduling in beta
  - title: "Kubernetes: Gang scheduling"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/gang-scheduling/
    note: Beta since 1.37 and disabled by default
  - title: "Kueue: Overview"
    url: https://kueue.sigs.k8s.io/docs/overview/
    note: Quotas, admission, preemption, and what it leaves to other components
  - title: "PyTorch Foundation welcomes Ray"
    url: https://pytorch.org/blog/pytorch-foundation-welcomes-ray-to-deliver-a-unified-open-source-ai-compute-stack/
    note: Ray became a foundation-hosted project in October 2025
  - title: "Ray 2.61.0 release notes"
    url: https://github.com/ray-project/ray/releases/tag/ray-2.61.0
    note: Token authentication on by default
---
Kubeflow is not one program. It is a set of projects for running ML on Kubernetes, and a community bundle that installs them together with Istio, Knative, a login service and more. The bundle is a platform to operate. Most teams need one or two of the parts.

```predict
q: A small team wants scheduled training on an existing cluster. Which is the smallest thing that does it?
options: ["The full Kubeflow distribution", "A Kubernetes CronJob running the training container", "A Ray cluster", "A service mesh"]
answer: 1
why: One container on a schedule needs no new system. Add parts when something specific is missing.
```

## The ecosystem at the end of 2026

Kubeflow graduated in the CNCF in July 2026. The 26.10 distribution ships Pipelines 2.18, Trainer 2.4 and KServe 0.21, and supports Kubernetes 1.35 to 1.37.

Check your tutorials against these:

- **Katib**, for trying many training settings, is deprecated. Its successor is an alpha `OptimizationJob` API in Trainer.
- **Notebooks v1** and **Pipelines v1 SDK support** are scheduled for removal in 27.03.
- **Trainer v2** replaces `PyTorchJob`, `TFJob` and `MPIJob` with one `TrainJob` that names a runtime. The platform team owns runtimes; users own jobs.

```yaml
apiVersion: trainer.kubeflow.org/v1alpha1
kind: TrainJob
metadata:
  name: eta-train
spec:
  runtimeRef:
    name: torch-distributed
  trainer:
    numNodes: 2
    image: registry.example.com/eta-train:1.4.2
```

**Ray** is a Python library and cluster for spreading data processing, training and serving over machines. It moved to the PyTorch Foundation in October 2025. **KubeRay** is the operator that runs Ray on Kubernetes. It overlaps with Trainer: choose Ray when your code wants to be a distributed Python program, Trainer when it is a training script that needs several pods. Note that Ray 2.61 turns token authentication on by default, so read the upgrade notes.

## The deadlock

A distributed job is useless until all its workers run. Kubernetes places pods one by one.

```scene
caption: Each job holds three of six GPUs and waits for a fourth that will never come.
nodes:
  a: { k: box, at: [2, 3], n: Job A, sub: has 3 of 4, s: slow }
  b: { k: box, at: [2, 11], n: Job B, sub: has 3 of 4, s: slow }
  g: { k: gpu, at: [9, 7], n: Six GPUs, sub: all held, s: hot }
links: [[a, g], [b, g]]
```

Starting all of a job's pods together or none is called gang scheduling. Kubernetes now has its own `PodGroup` API for it, beta in 1.37 and **off unless you enable it**. Volcano is a separate batch scheduler that has done it for years.

**Kueue** answers a different question: whose turn is it? Jobs wait in a queue until quota is free, then start. Teams can borrow idle quota and be preempted when the owner returns.

```yaml
apiVersion: kueue.x-k8s.io/v1beta2
kind: ClusterQueue
metadata:
  name: training
spec:
  namespaceSelector: {}
  resourceGroups:
    - coveredResources: ["nvidia.com/gpu"]
      flavors:
        - name: default-flavor
          resources:
            - name: "nvidia.com/gpu"
              nominalQuota: 6
```

This is a fragment: it also needs a `ResourceFlavor` and a `LocalQueue`, jobs carry the label `kueue.x-k8s.io/queue-name`, and if they request CPU or memory the queue has to cover those too. Quota stops the second job from starting at all until four are free. For pods that are admitted and still cannot all be placed, Kueue can be configured with `waitForPodsReady`, which evicts and requeues the whole job after a timeout.

Sharing and placing the GPUs themselves belongs to [GPUs on Kubernetes](/learn/model-serving/gpus-on-kubernetes).

```size
small: A Job or CronJob. One GPU needs no gang and no queue; if two people want it, a shared calendar works.
medium: Kueue once jobs wait for each other. Add Trainer or KubeRay only when one machine is too small for a training run.
large: A platform team owning runtimes and quotas, Kueue or Volcano for fairness, and the Kubeflow parts your users asked for by name.
```

## Where it still bites

Every operator you add has custom resources to upgrade, in an order, with each new Kubernetes version. Check the support matrix of all of them before upgrading the cluster.

A Ray cluster left running holds its GPUs whether or not it computes. Prefer a job that creates its cluster and removes it.

## When to ignore this lesson

If you train on a managed cloud service, the provider schedules for you. And if your models train in minutes on a CPU, which many useful ones do, none of this is your problem.
