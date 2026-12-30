---
title: Big clusters break on what every node does at once
summary: Find the loads that multiply with cluster size, and split the cluster before you reach the edge.
level: expert
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [scalability, list, watch, DaemonSet, API server load, thresholds]
models: [find-the-constraint, blast-radius, numbers-before-opinions]
check:
  - q: A per node agent lists all pods once a minute. The cluster grows from 50 nodes and 1,000 pods to 500 nodes and 10,000 pods. How does the data listed per minute change?
    options: ["About 10 times", "About 20 times", "About 100 times", "Unchanged"]
    answer: 2
    why: Ten times the callers, each receiving ten times the objects. Cost that multiplies two growing numbers is what surprises people.
  - q: A change passes in a 5 node staging cluster and overwhelms a 2,000 node cluster. What was missing?
    options: ["A longer soak on the staging cluster", "A staged rollout up to real size", "A bigger node in the staging cluster", "More unit tests for the change itself"]
    answer: 1
    why: The fault is a function of size. No duration on a small cluster reaches it.
  - q: A team is at 4,000 nodes and growing. What is usually the sounder next step?
    options: ["Tune until past 5,000", "Plan a second cluster", "Remove the DaemonSets", "Add a seventh etcd member"]
    answer: 1
    why: Separate clusters cap both the load and the blast radius. Pushing past tested limits means being alone with your problems.
sources:
  - title: "Kubernetes documentation: Considerations for large clusters"
    url: https://kubernetes.io/docs/setup/best-practices/cluster-large/
    note: Design limits, separate event storage
  - title: "SIG Scalability: Kubernetes scalability thresholds"
    url: https://raw.githubusercontent.com/kubernetes/community/main/sig-scalability/configs-and-limits/thresholds.md
    note: Objects, Services and endpoints thresholds, and that dimensions interact
  - title: "OpenAI: Scaling Kubernetes to 7,500 nodes"
    url: https://openai.com/index/scaling-kubernetes-to-7500-nodes/
    note: API server memory, endpoint watch load, separate events store, care with per node calls
  - title: "OpenAI: API, ChatGPT and Sora issue, 11 December 2024"
    url: https://status.openai.com/incidents/ctrsv3lwd797/write-up
    note: A per node telemetry service that overwhelmed large clusters only
---
Kubernetes publishes limits, and few clusters die by touching one. They die from load that grows faster than the cluster: something on every node, asking about everything.

```predict
q: A new agent runs on every node and passed testing on a 10 node cluster. You roll it to 1,000 nodes, and each call also returns 100 times more data. How does total API data compare with the test?
options: ["100 times", "1,000 times", "10,000 times", "The same per node, so no matter"]
answer: 2
why: 100 times the callers multiplied by 100 times the data per call. The test showed one ten-thousandth of the load.
```

## The published envelope

Kubernetes 1.38 is designed for up to 5,000 nodes, 110 pods per node, 150,000 pods and 300,000 containers, meeting all of these together. SIG Scalability also lists thresholds such as 10,000 Services and 250 endpoints per Service, and says plainly that they are not hard limits, that they interact, and that smaller control planes reach proportionally less.

So "we are under every limit" proves little. Object size, churn and the number of watchers matter as much as counts.

## What tends to hurt

- **Full lists.** Controllers, agents and scripts that ask for everything. See [the request path](/learn/kubernetes/request-path).
- **Churn.** Frequent status updates, restarting pods and events all write to etcd and fan out to watchers.
- **Admission webhooks,** which add their latency to every matching write.
- **The network floor:** proxy rule updates, DNS load, connection tracking tables and running out of pod addresses.

OpenAI's account of running 7,500 nodes is a useful list. They saw up to 70GB of heap on each API server, moved Events to their own etcd, and found that watches on one large set of endpoints cost roughly nodes squared until EndpointSlices cut that load by about a thousand times. Their rule is worth copying: be very careful with any request that scales with cluster size, and avoid having DaemonSets talk to the API server.

The same company later showed the price of one exception, when a telemetry service [took down large clusters](/replays/openai-december-2024). Staging was too small to show it.

## Watch these before the limit

```bash
kubectl get --raw /metrics | grep apiserver_storage_objects
kubectl get --raw /metrics | grep apiserver_flowcontrol_rejected
```

Add API request latency split by verb and resource, etcd database size and sync latency, and the scheduler's pending pods. A trend against node count tells you more than a threshold.

## Split before you tune

A second cluster costs some efficiency and some operations work. It buys a ceiling you do not approach and a failure that stops at one boundary. Past a few thousand nodes, and often far earlier for isolation, more clusters is the ordinary answer. Very large single clusters exist, run by people who change the control plane itself.

```size
small: Nothing here. A few nodes will not strain the control plane unless a script loops against it.
medium: Set requests on system add-ons as the cluster grows, check any new DaemonSet for list calls and watch events and object counts.
large: Load test at real size or roll agents out in steps, give Events their own etcd, define priority levels, and decide the maximum cluster size you will run before you reach it.
```

## Where it still bites

Add-ons are sized for small clusters; memory limits that were generous become restart loops at scale. Caches hide overload until they expire, so a rollout can finish everywhere before the first symptom. Wait longer than your longest cache lifetime between stages.

## When to ignore it

Under about a hundred nodes, this is unlikely to be your constraint. Database, application and budget come first.
