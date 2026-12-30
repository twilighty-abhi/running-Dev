---
title: A cluster's defaults trust every pod, so decide what each one may do
summary: Close the usual paths to cluster admin, enforce pod rules, and deny outbound traffic without breaking DNS.
level: design
minutes: 11
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [RBAC, privilege escalation, Pod Security Admission, default deny, NetworkPolicy, user namespace]
models: [blast-radius, follow-one-request]
check:
  - q: A service account may create pods in a namespace but may not read Secrets there. Can it get at them?
    options: ["No, RBAC forbids it", "Only with cluster-admin", "Only through etcd", "Yes, it can create a pod that mounts them"]
    answer: 3
    why: Creating workloads implies access to what those workloads can mount, including other service accounts.
  - q: After adding a default deny egress policy, an application reports that it cannot resolve a service name. What is missing?
    options: ["An egress rule allowing DNS to the cluster DNS pods", "An ingress rule on the service", "A restart of CoreDNS", "A ClusterRole"]
    answer: 0
    why: Looking up a name is outgoing traffic too, and the deny covers it until something allows port 53.
  - q: You apply a NetworkPolicy and traffic still flows. The YAML is correct. What should you check?
    options: ["Whether the pods have resource limits", "Whether the network plugin enforces NetworkPolicy", "The API server's clock", "The image tag"]
    answer: 1
    why: The object is only a request. A plugin that does not implement it silently does nothing.
sources:
  - title: "Kubernetes: RBAC good practices"
    url: https://kubernetes.io/docs/concepts/security/rbac-good-practices/
    note: Workload creation, list on Secrets, escalate, bind, impersonate and nodes/proxy
  - title: "Kubernetes: Pod Security Standards"
    url: https://kubernetes.io/docs/concepts/security/pod-security-standards/
    note: Privileged, Baseline and Restricted profiles
  - title: "Kubernetes: Pod Security Admission"
    url: https://kubernetes.io/docs/concepts/security/pod-security-admission/
    note: Namespace labels for enforce, audit and warn
  - title: "Kubernetes: Network Policies"
    url: https://kubernetes.io/docs/concepts/services-networking/network-policies/
    note: Isolation, additive rules, the plugin requirement and the namespace name label
  - title: "Kubernetes: Using NodeLocal DNSCache"
    url: https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/
    note: A link-local DNS address on each node changes what an egress rule must allow
  - title: "Kubernetes v1.36: User Namespaces are GA"
    url: https://kubernetes.io/blog/2026/04/23/kubernetes-v1-36-userns-ga/
    note: hostUsers false maps root in a container to an unprivileged host user
---
Out of the box, a pod can usually talk to every other pod and to the internet, and a namespace accepts whatever pod you hand it. That is friendly on day one and generous to an intruder later.

Four things close most of the distance: tight RBAC, pod rules, default deny networking and a small amount of admission policy.

```predict
q: You deny all egress from every pod in a namespace, then wonder why your app cannot reach the orders service, which you meant to allow by label. What fails first?
options: ["The connection to the orders pod", "The Service object is deleted", "The DNS lookup for its name"]
answer: 2
why: The client must ask cluster DNS before it can connect, and that question is egress as well.
```

## RBAC: the grants that are bigger than they look

- **Creating pods** (or Deployments, Jobs and so on) gives access to that namespace's Secrets, ConfigMaps, volumes and service accounts. With a privileged pod, it gives the node.
- **`list` or `watch` on Secrets** returns their contents.
- **`escalate`, `bind` and `impersonate`** break the rule that you cannot give what you do not have.
- **`get` on `nodes/proxy`** is not read-only. It reaches the kubelet, can run commands in pods, and skips audit logging and admission.
- **`system:masters`** bypasses RBAC, and removing bindings does not revoke it.

Look for wildcards, and for what your operators and add-ons were granted. They are often cluster-wide.

## Pod rules are built in

The Pod Security Standards have three profiles: Privileged, Baseline and Restricted. Label a namespace and the API server applies one, with no webhook to run:

```yaml kubernetes title="namespace.yaml"
apiVersion: v1
kind: Namespace
metadata:
  name: tiffin
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/warn: restricted
    pod-security.kubernetes.io/audit: restricted
```

Enforce Baseline now, warn on Restricted, fix what warns, then enforce Restricted. For workloads that can take it, `hostUsers: false` puts the pod in a user namespace, so root inside is an ordinary user on the node. It is generally available since 1.36.

## Deny outbound, then allow by name

Pods are non-isolated until a policy selects them. Once one does, only what some policy allows gets through, and policies add up. So keep one deny and add a small allow for each app.

```yaml kubernetes title="egress.yaml"
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: deny-egress, namespace: tiffin }
spec: { podSelector: {}, policyTypes: [Egress] }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: client-to-orders, namespace: tiffin }
spec:
  podSelector: { matchLabels: { app: client } }
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
          podSelector: { matchLabels: { k8s-app: kube-dns } }
      ports: [{ port: 53, protocol: UDP }, { port: 53, protocol: TCP }]
    - to:
        - podSelector: { matchLabels: { app: orders } }
      ports: [{ port: 80 }]
```

The DNS rule names both UDP and TCP, because large answers move to TCP. If your cluster runs NodeLocal DNSCache, pods ask a link-local address on the node instead, and you need a rule for that address. Check what `/etc/resolv.conf` says inside a pod.

If the namespace also denies ingress, `orders` needs a rule admitting the client. And nothing here works unless your network plugin enforces NetworkPolicy. Test with a connection that should fail.

The exercise **locked-out** in the course companion gives you exactly this broken state on your own cluster.

## Admission for your own rules

Pod Security does not know which registry you trust. Use a ValidatingAdmissionPolicy for field checks, and a policy engine for signature verification. Both, and the way a webhook can take a cluster down, are in [admission without outages](/learn/kubernetes/admission-without-outages).

```size
small: Pod Security labels, no cluster-admin for apps, and automountServiceAccountToken false where unused.
medium: Default deny egress and ingress per namespace with a template for DNS, RBAC in Git, and Restricted enforced for your own services.
large: Policy tests in CI, a regular report of paths to cluster admin, separate clusters or nodes for tenants who do not trust each other, and cluster-wide network rules.
```

## Where it still bites

NetworkPolicy works on addresses and ports. "Allow HTTPS to this vendor" needs the vendor's addresses, which change. Tools with domain-based rules or an egress proxy help, and both are extra parts to run.

Anything with `hostNetwork` is a special case where behaviour is undefined or ignored. And a namespace is not a hard wall between hostile tenants.

## When to skip it

On a single-purpose cluster where every workload is yours, per-app egress rules may cost more than they buy. Keep Pod Security and RBAC, and add egress control around the workloads that hold payment or personal data first.
