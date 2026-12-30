---
title: Choose who gets woken up, then choose the Kubernetes
summary: Pick managed, K3s, Talos, kubeadm, OpenShift or no cluster at all, by deciding who owns each layer.
level: design
minutes: 8
verified: 2026-12-31
applies: Kubernetes 1.36 to 1.38
terms: [EKS, GKE, AKS, K3s, Talos, kubeadm, OpenShift, managed Kubernetes, distribution]
models: [count-the-pagers, smallest-version]
check:
  - q: A team of three runs one web app and a database on a single cloud machine. Deploys take two minutes of downtime at night, which nobody minds. What should they do about Kubernetes?
    options: ["Move to a managed cluster now", "Stay as they are until a real pain appears", "Run K3s on the same machine for practice", "Build an HA kubeadm cluster"]
    answer: 1
    why: Nothing they have said is a problem a cluster solves. A cluster adds upgrades, certificates and failure modes. Practise on a laptop, not on production.
  - q: You move from a self-built cluster to a managed one. Which job is still yours?
    options: ["Replacing a failed etcd member", "Renewing API server certificates", "Fixing manifests that use a removed API", "Backing up the control plane disks"]
    answer: 2
    why: The provider runs the control plane. Your manifests, your controllers and your disruption budgets still have to survive each upgrade.
  - q: An edge site has one small machine per shop, no on-site staff, and can be reimaged from a repository in twenty minutes. What fits?
    options: ["Three-node HA cluster per shop", "A single K3s server with its default SQLite", "A managed cloud control plane per shop", "An external etcd topology"]
    answer: 1
    why: When rebuilding is cheaper than redundancy, one server is the right design. Extra nodes add parts that someone must look after at a site with nobody to do it.
sources:
  - title: "Amazon EKS pricing"
    url: https://aws.amazon.com/eks/pricing/
    note: Cluster fee per hour in standard and extended support
  - title: "Amazon EKS: Kubernetes version lifecycle"
    url: https://docs.aws.amazon.com/eks/latest/userguide/kubernetes-versions.html
    note: 14 months standard support, 12 extended, and the default upgrade policy
  - title: "GKE: Autopilot overview"
    url: https://cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview
    note: A mode in which the provider also manages nodes
  - title: "K3s: Architecture"
    url: https://docs.k3s.io/architecture
    note: Server and agent roles, datastores
  - title: "What is Talos Linux?"
    url: https://docs.siderolabs.com/talos/v1.14/overview/what-is-talos
    note: An immutable operating system managed only through an API
  - title: "Kubernetes: Options for highly available topology"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/ha-topology/
    note: What a kubeadm cluster asks you to build
---
The question is not which Kubernetes is best. It is which parts you are willing to fix at three in the morning. Every option below is the same API with a different line drawn between your work and somebody else's.

```predict
q: You run EKS and forget about a version. Fifteen months after it appeared on EKS, what has happened?
options: ["The cluster is stopped until you upgrade it", "Nothing changes, apart from no further patches", "It may be paying six times the cluster fee, in extended support", "It has been upgraded for you, nodes and all"]
answer: 2
why: Standard support lasts 14 months. Clusters created through the API, CLI or CloudFormation default to extended support, which costs $0.60 an hour instead of $0.10.
```

## Who owns what

| Option | You own | Fits |
|---|---|---|
| Managed (EKS, GKE, AKS) | Nodes, add-ons, workloads, upgrade timing | Almost any team already on that cloud |
| Managed with managed nodes (GKE Autopilot, EKS Auto Mode) | Workloads and their settings | Small teams that want to stop thinking about machines |
| K3s | Everything, but in one binary | Edge, home lab, CI, small production on your own machines |
| Talos | Everything, with no shell or package manager on the nodes | Your own hardware, run by people who want every change to go through an API |
| kubeadm | Everything, assembled piece by piece | Teams with platform staff, or anyone learning how it fits |
| OpenShift | Operations, with a supported product around them | Organisations that need a vendor to answer the phone |
| No cluster | One or two machines and a deploy script | Most small products |

K3s is Kubernetes with choices already made: it ships a network, DNS, an ingress controller and a simple service load balancer. That saves a week and means a kubeadm runbook will not match your cluster. kubeadm gives you a control plane and leaves the network, the load balancer, storage and the operating system to you.

Talos removes the thing most operators reach for first. There is no SSH. You configure and debug through its API, which stops drift and changes your habits. Try it on spare machines before you depend on it.

## The arithmetic of managed

An EKS control plane costs $0.10 an hour in standard support, about $73 a month. Three small machines that you run yourself for a control plane may rent for less. They also need etcd backups, certificate renewal, a load balancer and upgrades. If that takes you even two hours a month, $73 is the cheaper side.

The sum changes with numbers. Ten clusters are $730 a month, and ten that slid into extended support are $4,380. It also changes where there is no cloud: on your own hardware, in a shop, on a ship.

Managed does not mean finished. The provider will not fix your disruption budget, find your use of a removed API, or notice that your webhook blocks every new pod.

## When the answer is no cluster

Ask what you want that one machine cannot give. Surviving a dead machine without a person, many services with many owners deploying independently, or scaling that changes hour to hour are real answers. "We will need it later" is not: containers and a health check move to a cluster later without much pain. See [do we need this yet](/learn/judgement/do-we-need-this-yet).

```size
small: No cluster. One machine with Docker Compose, backups you have restored, and a deploy script. If a client insists on Kubernetes, use a managed one.
medium: A managed cluster, or three K3s servers if the machines must be yours. One production cluster and one for testing upgrades.
large: Managed where you are in a cloud, a single chosen distribution elsewhere, and a written reason for every exception. The cost of variety is that every runbook comes in versions.
```

## Where it still bites

The line between you and a provider moves with each feature you switch on. Managed node groups are still yours to upgrade on EKS. Providers also upgrade control planes on their own schedule once a version runs out of support, at a time you did not choose. Put the end dates in a calendar.

## When to ignore this lesson

If you are learning, build the hard way once. A kubeadm cluster on three virtual machines teaches what a managed service hides, and that knowledge is what you use when the managed one behaves strangely. Keep it away from customers until you can rebuild it from your notes.
