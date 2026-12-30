---
title: Kubernetes sees a GPU as a number until you give it something better
summary: Know which layer to check when a pod cannot see its GPU, and when Dynamic Resource Allocation is worth adopting.
level: operate
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38, GPU Operator 26.7
terms: [device plugin, GPU Operator, DRA, ResourceClaim, DeviceClass]
models: [follow-one-request, one-change-at-a-time]
check:
  - q: A pod requesting nvidia.com/gpu stays Pending although the node has a GPU card. What do you check first?
    options: ["The application code and its logs", "Whether the node lists nvidia.com/gpu as allocatable", "The model file format", "DNS"]
    answer: 1
    why: If the driver or device plugin is not working, the node advertises no GPU and the scheduler has nothing to give.
  - q: With the device plugin, how do you ask for "a GPU with at least 40 GB"?
    options: ["A memory request on the container", "You cannot; you label nodes and select them", "nvidia.com/gpu-memory", "A larger CPU request"]
    answer: 1
    why: The plugin advertises whole countable units. Attributes need node labels, or Dynamic Resource Allocation.
  - q: Your cluster is Kubernetes 1.38 and the GPU Operator validates 1.33 to 1.37. What should you do?
    options: ["Install it and hope that nothing in the stack has changed", "Check the support matrix and hold the upgrade, or accept an untested pair knowingly", "Remove the operator", "Downgrade the GPU"]
    answer: 1
    why: Drivers and vendor components trail Kubernetes releases. The GPU stack is part of your upgrade plan.
sources:
  - title: "Kubernetes: Schedule GPUs"
    url: https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/
    note: Device plugins and how GPU limits work
  - title: "Kubernetes: Dynamic Resource Allocation"
    url: https://kubernetes.io/docs/concepts/scheduling-eviction/dynamic-resource-allocation/
    note: Stable feature; ResourceSlices, claims, classes and CEL filters
  - title: "Kubernetes 1.38 release"
    url: https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/
    note: Partitionable devices stable, workload-aware scheduling stages
  - title: "NVIDIA GPU Operator"
    url: https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/index.html
    note: Components the operator manages
  - title: "GPU Operator: Platform support"
    url: https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/platform-support.html
    note: Validated Kubernetes versions
  - title: "NVIDIA DRA driver"
    url: https://dra-driver-nvidia-gpu.sigs.k8s.io/docs/
    note: What the DRA driver can allocate
---
Out of the box, Kubernetes knows nothing about GPUs. A chain of software has to work before the scheduler even learns one exists, and most "GPU problems" are a broken link in that chain.

```predict
q: A node has a new GPU and a fresh operating system. You deploy a pod that asks for one GPU. What happens?
options: ["It runs", "It stays Pending, because nothing has told Kubernetes there is a GPU", "It runs on the CPU until a GPU is found", "The node reboots"]
answer: 1
why: The driver, the container toolkit and a device plugin must be in place before the node advertises any GPU.
```

## The chain

1. **Driver** on the host.
2. **Container toolkit,** which lets the runtime pass the device into a container.
3. **Device plugin,** which tells the kubelet "this node has 2 of `nvidia.com/gpu`".
4. **Labels** describing the card, from feature discovery.
5. **DCGM exporter** for metrics.

The **GPU Operator** installs and upgrades all of these as pods. Use it unless your cloud's node image already does the job; running both means two things managing one driver.

```bash
kubectl get pods -n gpu-operator
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.allocatable.nvidia\.com/gpu}{"\n"}{end}'
```

Read the second command's output first. An empty count means stop debugging your application. On K3s, install the NVIDIA container runtime on the host and set `runtimeClassName: nvidia` where needed.

## Asking the old way

```yaml
resources:
  limits:
    nvidia.com/gpu: 1
```

GPUs go in `limits`. They are whole numbers, never shared between containers, and carry no attributes. Also taint GPU nodes so that ordinary pods do not settle on your most expensive machines.

## Asking with DRA

**Dynamic Resource Allocation** is the newer API, stable in current Kubernetes. A driver publishes each device and its attributes as `ResourceSlice` objects. You write a claim against a `DeviceClass` and filter with expressions.

```yaml kubernetes title="claim-template.yaml"
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: one-gpu
spec:
  spec:
    devices:
      requests:
        - name: gpu
          exactly:
            deviceClassName: gpu.nvidia.com
```

The pod refers to the template under `spec.resourceClaims`, and the container lists it under `resources.claims`. In 1.38, partitionable devices are stable, so a driver can offer slices of one card and the scheduler will not hand out two that overlap.

Stable in Kubernetes is not the same as supported by your driver and platform. Check NVIDIA's DRA driver feature by feature before relying on one.

## Groups of pods

A model spread over several pods is useless until all of them run. Gang scheduling (all or nothing) reached beta in 1.37; Kueue and similar tools do it today. See [multiple GPUs](/learn/model-serving/multi-gpu-and-routing).

```size
small: No Kubernetes. A GPU machine, a container runtime with the NVIDIA toolkit, and one compose file.
medium: A GPU node pool with the operator or the cloud's image, the device plugin, taints, and DCGM metrics.
large: DRA where the attributes and partitioning pay, quotas per team, and automated checks that keep a new or faulty node tainted until it passes.
```

## Where it bites

Versions are coupled: kernel, driver, CUDA libraries in your image, operator and Kubernetes. GPU Operator 26.7.3 lists Kubernetes 1.33 to 1.37 as validated, so a prompt move to 1.38 leaves that matrix. Upgrade a test node first.

Restarting the driver evicts GPU work. Treat it as node maintenance, with a drain, and remember that the replacement pod must load its model again.

## When to skip it

One model on one box does not need a scheduler. A managed endpoint needs none of this. And if your device plugin setup works with whole GPUs, DRA can wait until you need something it cannot express.
