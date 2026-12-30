---
title: Upgrade small and often, or you will upgrade in a panic
summary: Order the work correctly, find removed APIs first, drain without getting stuck, and know your way back.
level: design
minutes: 12
verified: 2026-12-31
applies: Kubernetes 1.37 to 1.38
terms: [version skew, drain, cordon, PodDisruptionBudget, deprecated API, blue/green cluster, emulated version]
models: [one-way-door, undo-first]
check:
  - q: Your control plane is at 1.35 and you want 1.38. How do you get there?
    options: ["Jump straight to 1.38", "One minor version at a time, control plane first", "Upgrade the nodes to 1.38 first", "Upgrade everything at once"]
    answer: 1
    why: API servers must not skip minor versions, and kubelets must never be newer than the API server. That makes it three control plane upgrades in order.
  - q: A drain has retried the same pod for ten minutes. The deployment has one replica and a budget of minAvailable 1. What is the right fix?
    options: ["Force delete every pod on the node", "Give the app a second ready replica that can run elsewhere", "Delete the node object", "Restart the API server"]
    answer: 1
    why: The budget allows zero disruptions, so eviction is refused for ever. Fix the budget or the replica count with the owner. Deleting pods bypasses the protection they asked for.
  - q: Why is a new cluster beside the old one a better way back than an in-place upgrade?
    options: ["It is always cheaper", "You return by moving traffic, with the old cluster untouched", "It needs no backups", "It skips version skew rules for good"]
    answer: 1
    why: In-place upgrades have no general downgrade path. The price is duplicate capacity and moving or externalising state.
sources:
  - title: "Kubernetes: Version skew policy"
    url: https://kubernetes.io/releases/version-skew-policy/
    note: Supported versions, skew limits and upgrade order
  - title: "Kubernetes: Upgrading kubeadm clusters (1.37 to 1.38)"
    url: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
    note: Commands, order and certificate renewal
  - title: "Kubernetes: Safely drain a node"
    url: https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/
    note: Eviction and budgets
  - title: "Kubernetes: Disruption budgets"
    url: https://kubernetes.io/docs/tasks/run-application/configure-pdb/
    note: Budgets that block drains, and the unhealthy pod policy
  - title: "Kubernetes: Deprecation policy"
    url: https://kubernetes.io/docs/reference/using-api/deprecation-policy/
    note: API lifetimes, warnings and the metric for deprecated requests
  - title: "Kubernetes v1.38 release announcement"
    url: https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/
    note: APIs removed in 1.38
  - title: "K3s: Manual upgrades"
    url: https://docs.k3s.io/upgrades/manual
    note: Servers first, one at a time, keeping the same arguments
  - title: "Amazon EKS: Roll back a cluster version"
    url: https://docs.aws.amazon.com/eks/latest/userguide/rollback-cluster.html
    note: Seven days, one minor version, control plane only
---
Kubernetes releases about three times a year and supports the latest three minor versions, today 1.36, 1.37 and 1.38. Stand still for a year and you are out. Then you must climb several versions in a hurry, each with its removals, and there is no skipping.

```predict
q: Your API servers are at 1.38. Which kubelet versions may join them?
options: ["1.38 only", "1.37 and 1.38", "1.35 to 1.38", "Any version"]
answer: 2
why: A kubelet may be up to three minor versions older than the API server and never newer.
```

## Order

1. Latest patch of the current minor.
2. API servers, one at a time. In an HA cluster the newest and oldest may differ by one minor.
3. Controller manager and scheduler. kubeadm handles steps 2 and 3 node by node.
4. Nodes: drain, upgrade kubelet, uncordon.
5. Add-ons, on whatever schedule their compatibility demands: network plugin, storage drivers, ingress, operators.

The three version allowance lets you move the control plane twice and nodes once. It saves a round of drains and spends your slack.

## Before you touch anything

Read the release notes for every version you cross. Then ask the cluster what old APIs it is being asked for:

```bash
kubectl get --raw /metrics | grep '^apiserver_requested_deprecated_apis'
```

The `removed_release` label names the version that stops serving it. This only counts requests since that API server started, and each server keeps its own count, so also search your Git repositories and Helm charts. 1.38, for instance, removes `metrics.k8s.io/v1alpha1`. Also check node prerequisites (1.38 needs cgroup v2 by default), webhooks and add-on support. Take a [snapshot](/learn/clusters/etcd-care). Rehearse on a cluster that looks like production, including its add-ons.

## kubeadm, in short

On the first control plane node, after switching the package repository to the new minor:

```bash
sudo apt-mark unhold kubeadm && sudo apt-get update && \
  sudo apt-get install -y kubeadm='1.38.0-*' && sudo apt-mark hold kubeadm
sudo kubeadm upgrade plan
sudo kubeadm upgrade apply v1.38.0
```

Other control plane nodes run `sudo kubeadm upgrade node`. Then, for each node:

```bash
kubectl drain "$NODE" --ignore-daemonsets
# on the node: upgrade kubelet and kubectl packages as above, then
sudo systemctl daemon-reload && sudo systemctl restart kubelet
kubectl uncordon "$NODE"
```

Workers also run `sudo kubeadm upgrade node` first. On K3s, upgrade servers one at a time, then agents, by rerunning the install script with the new `INSTALL_K3S_VERSION` and the same configuration. At the end of 2026 the stable K3s channel is on 1.37 while upstream has released 1.38.

## Drains that stick

```text
error when evicting pods/"payments-8c4dfd6b7-m86bj" -n "shop" (will retry after 5s):
Cannot evict pod as it would violate the pod's disruption budget.
```

That is a drain doing its job. `kubectl get pdb -A` shows which budget allows zero disruptions. Usual causes: one replica with `minAvailable: 1`; a second replica that exists but cannot schedule; or pods already broken. For the last, set `unhealthyPodEvictionPolicy: AlwaysAllow` on the budget. Never make `--force` or `--disable-eviction` part of the routine.

## Your way back

Restoring etcd is not a downgrade: it rewinds your objects and does nothing to binaries or data. Choose your retreat before you start.

| Way back | Cost | Limit |
|---|---|---|
| Upstream emulated version (`--emulated-version`) | A second step to finish | Lets a new binary behave like an older one while you watch |
| Managed rollback, such as EKS | None up front | Within 7 days, one minor, control plane only |
| New cluster beside the old | Up to double capacity | State, DNS and addresses must move |

A second cluster is the strongest, and it proves you can build one. It suits stateless services with data held outside. See [the upgrade story](/stories/an-upgrade) for an in-place run.

```size
small: Upgrade a few weeks after each new minor reaches your distribution. One node, expect a short gap, pick a quiet hour.
medium: Two upgrades a year at least, a test cluster first, budgets reviewed with app owners, nodes one at a time.
large: A fleet schedule in waves with automatic health gates, a canary cluster that runs real traffic, and drain failures reported to the owning team.
```

## Where it still bites

A version can pass every check and still break you through a changed default, a renamed label that some selector depends on, or an add-on that was never tested on it. Draining moves load: keep room for one node's worth of pods. Webhooks that must answer for new pods can deadlock their own restart.

## When to ignore this

A short-lived cluster that you rebuild from code weekly never needs upgrading. Build the next one on the new version and throw the old one away.
