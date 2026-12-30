---
title: Replace nodes, do not repair them by hand
summary: Roll node images like releases, let autoscalers add and remove machines, and put a brake on automatic repair.
level: design
minutes: 9
verified: 2026-12-31
terms: [node image, immutable, autoscaling, consolidation, Karpenter, Cluster Autoscaler, spot, node repair]
models: [blast-radius, static-stability]
check:
  - q: A kernel fix is out. An engineer proposes SSHing to all forty nodes to patch and reboot them. What is better?
    options: ["Do the same patching, but at night and in pairs", "Build a new node image and replace nodes a few at a time", "Wait and take the fix with next year's upgrade", "Patch the control plane nodes and leave the workers"]
    answer: 1
    why: A new image gives every node the same known state, goes through drain and can stop after the first bad one. Hand patching leaves differences nobody recorded.
  - q: The control plane is unreachable to kubelets for twenty minutes and node auto-repair is on. What is the danger?
    options: ["Nothing happens, because repair needs the API too", "Healthy workers are destroyed and recreated because they cannot report", "etcd loses quorum as the workers drop away", "The autoscaler removes the control plane nodes"]
    answer: 1
    why: Silence looks like failure. A GKE cluster did exactly this during a webhook outage. Limit how many nodes repair may touch.
  - q: Which workload should not run on spot instances?
    options: ["Stateless web replicas spread over several instance types", "Retryable batch jobs", "Quorum members such as etcd", "CI runners"]
    answer: 2
    why: Several can be reclaimed together with two minutes' notice. Losing a majority stops the cluster.
sources:
  - title: "Kubernetes: Node autoscaling"
    url: https://kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/
    note: Provisioning and consolidation by requests, Cluster Autoscaler and Karpenter
  - title: "Karpenter: Disruption"
    url: https://karpenter.sh/docs/concepts/disruption/
    note: Disruption budgets, consolidation, drains that can wait for ever
  - title: "AWS: Spot Instance interruption notices"
    url: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html
    note: Two minute warning on a best effort basis
  - title: "Kubernetes: Monitor node health"
    url: https://kubernetes.io/docs/tasks/debug/debug-cluster/monitor-node-health/
    note: Node Problem Detector
  - title: "Jetstack: a webhook outage on GKE"
    url: https://jetstack-website.pages.dev/blog/gke-webhook-outage
    note: Auto-repair recreating nodes that could not report
---
A node that someone fixed by hand is a node that cannot be recreated. Six months later it behaves differently and nobody knows why. Treat nodes as output of an image and a configuration, and when one is wrong, replace it.

The exceptions are real: a single home server, a licence tied to hardware, a machine with irreplaceable local disks. Name them as exceptions.

```predict
q: A node autoscaler looks at a cluster where pods request 90% of the CPU and use 15%. A new pod does not fit on paper. What happens?
options: ["It is placed anyway, since CPU is idle", "A new node is added", "The autoscaler waits for usage to rise", "Older pods are shrunk"]
answer: 1
why: Scheduling, provisioning and consolidation work from requests, not measured use. Oversized requests buy machines.
```

## Images roll like releases

Build the node image in a pipeline: operating system, runtime, kubelet, settings. Roll it to a canary pool, wait, then continue in waves, and stop on failed health. Immutable systems such as Talos, or a cloud provider's node images, make this the only way to change a node.

Do not let every node update itself on the same timer. An automatic update that runs everywhere at once is a deploy to the whole fleet with no canary.

Replacement is a drain, so it needs the things drains need: two or more replicas, budgets that allow one to go, and somewhere for it to land. It also removes local disks. Know which pods have them.

## Autoscaling

**Cluster Autoscaler** adds and removes machines in node groups you defined. **Karpenter** picks instance types for the pods that are waiting and repacks nodes to save money. Both react after pods fail to schedule, so a new node costs minutes. Keep spare room for spikes faster than that.

Consolidation saves money by evicting pods, which is disruption you asked for. Set disruption budgets on the autoscaler as well as on apps. A drain can wait for ever if replacements cannot start until the node is gone, so set a termination limit where your tool offers one.

## Spot

Spot capacity is cheap because it can be taken back. AWS sends a notice two minutes ahead, on a best effort basis. Use it for stateless, retryable work spread over many instance types and zones, with a base of ordinary nodes underneath. Never put a majority of anything on it.

## Repair, with a brake

Automatic repair replaces nodes that stop reporting or fail checks. Node Problem Detector adds conditions for kernel and runtime faults that `Ready` misses. But the repairer cannot tell a dead node from a broken path to the control plane. In one published GKE incident a webhook blocked the API server, kubelets could not report, and auto-repair kept destroying nodes.

So cap how many may be replaced at once, stop entirely when more than a fraction are unhealthy, and page a person.

```size
small: Managed node pool or one image you can rebuild from a script. Patch monthly, one node at a time.
medium: Images built in CI, a canary pool, an autoscaler with a ceiling, and alerts on pods stuck Pending.
large: Automated replacement with a maximum node age, several pools by failure and hardware type, repair limits, and waves across clusters.
```

## Where it still bites

A node age limit forces replacement even when you are busy. That is the point, and it will find every app that cannot survive an eviction, some at a bad moment. An autoscaler with no ceiling turns a runaway job into a bill. Cloud capacity can simply be unavailable when you ask.

## When to ignore this

Three small servers in a cupboard do not need autoscaling or image waves. Keep the install scripted, and reinstall one now and then to prove the script still works.
