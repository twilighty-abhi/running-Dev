---
title: A namespace is a folder with a permission system, not a wall
summary: Choose between namespaces, virtual clusters and separate clusters from how much the tenants trust each other.
level: design
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [namespace, ResourceQuota, LimitRange, NetworkPolicy, virtual cluster, vCluster, hard tenancy, soft tenancy]
models: [blast-radius, smallest-version]
check:
  - q: After adding a CPU quota to a namespace, a team's pods are rejected. Their manifests did not change. Why?
    options: ["The new quota counts as full before anything runs", "With a compute quota, pods must declare requests or limits", "Adding a quota deletes and recreates running pods", "The quota reset the permissions in the namespace"]
    answer: 1
    why: Once a quota covers CPU requests, a pod that declares none is refused. A LimitRange can supply defaults.
  - q: Two teams need different versions of the same custom resource definition. Separate namespaces in one cluster?
    options: ["Yes, since custom definitions live inside a namespace", "No, definitions are cluster wide, so use virtual or separate clusters", "Yes, if RBAC limits who can read each version", "Only if each namespace also has a resource quota"]
    answer: 1
    why: Namespaces cannot scope cluster-wide objects such as definitions, storage classes and webhooks.
  - q: You sell a service where customers upload code that you run. What is the sensible starting point?
    options: ["One namespace per customer with RBAC", "Separate clusters or strong sandboxing with dedicated nodes", "A shared namespace and quotas", "A label per customer"]
    answer: 1
    why: Untrusted code attacks the shared kernel and the shared API. Namespaces and quotas protect against accidents, not attackers.
sources:
  - title: "Kubernetes: Multi-tenancy"
    url: https://kubernetes.io/docs/concepts/security/multi-tenancy/
    note: Hard and soft tenancy, namespace and virtual control plane isolation, sandboxing
  - title: "Kubernetes: Resource quotas"
    url: https://kubernetes.io/docs/concepts/policy/resource-quotas/
    note: Enforcement and the need to declare requests
  - title: "vCluster: What are virtual clusters?"
    url: https://www.vcluster.com/docs/vcluster/introduction/what-are-virtual-clusters
    note: Shared and private nodes, and what shared nodes do not protect against
---
The first question is not a technical one. If a tenant behaved badly, on purpose, what may they damage? "Nothing of anyone else's" and "we will talk to them" lead to very different clusters.

```predict
q: Team A has a namespace with tight RBAC. Team B's pods have no network policy. Can A's pods connect to B's database service?
options: ["No, each namespace has its own separate network", "Yes, unless a network policy and a plugin that enforces it say no", "Only if A is granted a ClusterRole on B's namespace", "Only when the two pods land on the same node"]
answer: 1
why: RBAC controls the Kubernetes API. Traffic between pods is open by default, whatever the namespace.
```

## Levels of separation

| Level | Separates | Leaves shared |
|---|---|---|
| Namespace and RBAC | Names and API permissions | Network, nodes, cluster-wide objects |
| Plus quota and LimitRange | Share of CPU, memory and object counts | API server load, disk and network IO |
| Plus network policy and Pod Security | Traffic and pod privileges | The kernel |
| Plus dedicated nodes or sandboxed runtimes | The host or kernel | The API server |
| Virtual cluster | Its own API server and definitions | Usually the nodes |
| Separate cluster | Nearly everything | Your tooling and accounts |

For teams inside one company, the first three together are usually right. Make a namespace from a template, so that none is missing a part:

```yaml kubernetes title="tenant.yaml"
apiVersion: v1
kind: Namespace
metadata:
  name: payments
  labels:
    pod-security.kubernetes.io/enforce: baseline
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: budget
  namespace: payments
spec:
  hard:
    requests.cpu: "8"
    requests.memory: 16Gi
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: same-namespace-only
  namespace: payments
spec:
  podSelector: {}
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector: {}
```

The policy also blocks your ingress controller and monitoring until you allow them, and does nothing if your network plugin does not enforce policies. Add a LimitRange for default requests. Let teams manage their own namespace, and keep definitions, webhooks and cluster roles with the platform team.

## Virtual clusters

A virtual cluster runs its own API server, typically as pods inside a host cluster. A tenant can install definitions and act as admin in it. With shared nodes, vCluster's own documentation says this is not a security boundary for untrusted tenants; private nodes are the stronger form. It suits teams and test environments that need freedom without a full cluster each.

```size
small: One cluster, a namespace per app, and a separate cluster for production if you can afford one. Do not build tenancy for one team.
medium: Namespace per team from a template, quotas, default network policy, and separate production and test clusters.
large: A written tenancy model with two or three tiers, separate clusters for regulated or untrusted workloads, and automation that creates and audits tenants.
```

## Where it still bites

Cluster-wide things leak across any namespace boundary: one team's webhook blocks everyone's pods, one controller's list calls slow the API for all, one definition upgrade breaks another team. Priority classes let a greedy team evict others unless you restrict them.

## When to ignore this

If everyone who can deploy could also read each other's code and pager, elaborate walls buy little. Use namespaces for tidiness and quotas against accidents, and spend the effort elsewhere. See [cluster hardening](/learn/security/cluster-hardening) when that stops being true.
