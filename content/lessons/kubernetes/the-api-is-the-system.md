---
title: A successful apply only means it was written down
summary: Read any cluster problem as a chain of loops, and find the last one that did its job.
level: diagnose
minutes: 8
verified: 2026-12-31
applies: Kubernetes 1.37 and 1.38
terms: [API server, desired state, status, conditions, events, control plane]
models: [follow-one-request]
check:
  - q: A pipeline runs kubectl apply on a Deployment, gets "configured" and turns green. Ten minutes later no new pod exists. What did the green step prove?
    options: ["The new pods started once", "The API server accepted and stored the object", "The image exists in the registry", "The cluster has room for the pods"]
    answer: 1
    why: Apply ends when the object is stored. Creating pods, placing them and pulling images happen later, by other components. Wait on the rollout status if the pipeline needs to know.
  - q: A Deployment shows 1 of 2 pods, and no second pod object exists at all. Where do you look first?
    options: ["The kubelet log on a node", "The scheduler's events", "Events on the ReplicaSet", "The Service's EndpointSlices"]
    answer: 2
    why: No pod object means the scheduler and kubelet have nothing to act on. The ReplicaSet controller creates pods, so its events carry the refusal, such as a quota or a webhook.
  - q: The control plane is down for an hour. A container on a healthy node crashes. What happens?
    options: ["The kubelet restarts it on that node", "Nothing runs it again until the API is back", "Another node takes it over", "The Service deletes it"]
    answer: 0
    why: The kubelet already knows the pods bound to it and can restart containers without the API. Moving a pod elsewhere needs the control plane.
sources:
  - title: "Kubernetes documentation: Controllers"
    url: https://kubernetes.io/docs/concepts/architecture/controller/
    note: Control loops that move current state toward desired state
  - title: "Kubernetes documentation: Components"
    url: https://kubernetes.io/docs/concepts/overview/components/
    note: What each control plane and node component does
  - title: "OpenAI: API, ChatGPT and Sora issue, 11 December 2024"
    url: https://status.openai.com/incidents/ctrsv3lwd797/write-up
    note: A data plane that depended on the control plane through DNS
  - title: "Kubernetes: kube-apiserver reference"
    url: https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/
    note: Events are kept for one hour by default
---
`kubectl apply` answers in under a second and says "configured". That means one thing: the API server accepted your object and stored it. No container has started. None may ever start.

Kubernetes is a store of objects that say what you want, with many small programs around it. Each watches some objects, compares wanted with actual, and writes what it did back to the store. They rarely call each other. Learn the chain and most debugging becomes finding where it stopped.

```predict
q: A namespace has a quota of one pod. You create a Deployment with two replicas. What does the command that creates it do?
options: ["Fails with a quota error", "Succeeds, and one pod is refused later", "Succeeds, and one pod stays Pending", "Fails and creates nothing"]
answer: 1
why: The quota counts pods, and a Deployment is not a pod. The object is stored. The refusal happens when the ReplicaSet controller tries to create the second pod, long after your command returned.
```

## Where the refusal hides

Here is that case on a test cluster. Both commands reported success. The Deployment shows `1/2`, and no second pod exists, not even a Pending one. The reason is one level down:

```text
$ kubectl -n q get events | grep quota
Warning  FailedCreate  replicaset/two-5cdf9688d  Error creating: pods
"two-5cdf9688d-6b8r6" is forbidden: exceeded quota: small,
requested: pods=1, used: pods=1, limited: pods=1
```

The Deployment also records it, as a condition named `ReplicaFailure`. `kubectl get pods` would never have told you.

## Read the chain from the top

A Deployment becomes traffic in steps, each done by a different actor:

| You see | Last actor that worked | Ask next |
|---|---|---|
| Apply rejected | none | the error text |
| Deployment, no ReplicaSet | API server | controller manager |
| ReplicaSet, no pods | Deployment controller | events on the ReplicaSet |
| Pod `Pending` | ReplicaSet controller | scheduler events on the pod |
| `ContainerCreating` | scheduler | network, volume, image events |
| Running, not `Ready` | kubelet | the readiness probe |
| Ready, no traffic | kubelet | EndpointSlices, then the node's proxy rules |

Each object carries two halves. `spec` is what someone wants. `status` is what a controller last reported. `metadata.generation` rises when the spec changes, and `status.observedGeneration` says which version the controller has seen. If they differ, the status you are reading is old news.

Events explain, but they are not a log you can rely on later. The API server keeps them for one hour by default. Ship them somewhere if you want them for a review.

## Make the pipeline wait

A deploy step that stops at apply reports success for a release that never ran. Add one line:

```bash
kubectl rollout status deployment/web --timeout=5m
```

It exits with an error if the rollout does not finish. It does not roll anything back, so decide what the pipeline does then.

## What keeps running without the control plane

Containers that are running keep running. The kubelet restarts crashed ones, and the proxy rules already on each node keep sending traffic. What stops is change: no rescheduling, no scaling, no endpoint updates. A dead node's pods stay dead, and a pod that goes unready may still get traffic.

"Keeps running" has holes. Anything that asks the API at run time stops working, and cluster DNS is built from the API. In December 2024 OpenAI's new telemetry service overwhelmed the API servers in large clusters, and DNS-based service discovery failed with them once cached records expired. You can [step through that outage](/replays/openai-december-2024).

```size
small: One managed control plane and no plan for losing it. Put the rollout status line in the deploy script. That is the whole lesson for you.
medium: Alert on Deployments that are short of replicas for ten minutes, and keep events in your log store. Know which of your services call the Kubernetes API while serving a request.
large: List every data plane dependency on the control plane, including DNS, webhooks and your own controllers. Test with the API blocked. Watch time from apply to Ready as a number.
```

## Where it still bites

The chain model assumes that each loop is healthy and reading fresh data. A controller that is crash looping leaves no event at all, only silence, so check its pod and logs when a step never begins. Custom controllers from operators often report nothing useful in status. And two controllers that disagree about one field will overwrite each other for ever while every command succeeds.

## When to ignore it

If you run one service on a platform that hides the cluster and shows you a deploy log, trust the log. You need this chain on the day the log says "deploying" for twenty minutes.
