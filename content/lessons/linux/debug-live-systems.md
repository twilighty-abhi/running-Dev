---
title: Capture the evidence before you restart anything
summary: Inspect a running pod or node with ephemeral containers, nsenter and /proc, in an order that does not destroy what you came to find.
level: operate
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [ephemeral container, kubectl debug, crictl, nsenter, distroless, /proc, break-glass]
models: [undo-first, one-change-at-a-time]
check:
  - q: A distroless pod is misbehaving. You need a shell that can see its processes. What do you run?
    options: ["kubectl exec with sh", "kubectl debug with --image and --target", "Edit the deployment to use a full image", "Delete the pod"]
    answer: 1
    why: kubectl debug adds an ephemeral container, and --target joins the process namespace of the named container. There is no sh to exec into.
  - q: Why prefer draining or removing a sick pod from its Service over deleting it?
    options: ["Deleting costs more", "It stops users being harmed while keeping the process to examine", "A deleted pod cannot be created again", "Drains are faster"]
    answer: 1
    why: Changing a label takes it out of the Service selector. The ReplicaSet makes a replacement and the sick one stays for study.
  - q: kubectl debug node/x was run without a profile and chroot /host fails. Why?
    options: ["The node has no filesystem", "The debug pod is not privileged by default", "chroot is removed from Linux", "The image is too small"]
    answer: 1
    why: The default node debug pod is not privileged. Use the sysadmin profile when you need that, and delete the pod afterwards.
sources:
  - title: "Kubernetes: Debug running pods"
    url: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
    note: Ephemeral containers, --target, --copy-to, profiles, permissions
  - title: "Kubernetes: Ephemeral containers"
    url: https://kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/
    note: They cannot be changed or removed once added
  - title: "Kubernetes: Debug nodes with kubectl"
    url: https://kubernetes.io/docs/tasks/debug/debug-cluster/kubectl-node-debug/
    note: The host filesystem at /host and the privilege limits
  - title: "Kubernetes: Debug nodes with crictl"
    url: https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/
    note: Listing pods, containers and logs at the runtime
  - title: "nsenter(1)"
    url: https://man7.org/linux/man-pages/man1/nsenter.1.html
    note: Joining chosen namespaces of a target process
---
A restart often fixes the symptom and always removes the evidence: the heap, the open sockets, the blocked threads. Take two minutes to collect them, or take the sick instance out of service and keep it.

```predict
q: You add a debug container to a running pod. When you are done, can you remove it from the pod?
options: ["Yes, with kubectl delete", "No, it stays in the pod spec until the pod is gone", "It removes itself after an hour"]
answer: 1
why: Ephemeral containers cannot be changed or removed once added. Exit it, and replace the pod later if that matters.
```

## Least intrusive first

1. Metrics, logs and events. They change nothing.
2. Read-only inspection: `/proc`, `/sys/fs/cgroup`, `ss`.
3. Sampling: profiles and short captures.
4. Attaching: debug containers, debuggers, `strace`.
5. Changing state: signals, settings, restarts.

## From the cluster

```bash
kubectl describe pod api-7d9f   # last state, reason, events
kubectl logs api-7d9f --previous
kubectl debug -it api-7d9f --image=busybox:1.28 --target=api
```

`--target` shares the process namespace of that container, so `ps` shows the application, and `/proc/<pid>/root/` shows its files. The runtime has to support it. When you need a different command or image, work on a copy and leave the original alone:

```bash
kubectl debug api-7d9f -it --copy-to=api-debug --container=api -- sh
```

Debug profiles set the privileges: `general` (the default), `baseline`, `restricted`, `netadmin` and `sysadmin`. If the pod runs as non-root, some capabilities a profile grants may not take effect.

## From the node

```bash
kubectl debug node/worker-3 -it --image=ubuntu --profile=sysadmin
chroot /host
crictl ps --name api
crictl inspect "$CONTAINER" | grep -m1 '"pid"'
nsenter -t "$PID" -n ss -tnp
cat "/proc/$PID/limits"
ls "/proc/$PID/fd" | wc -l
```

`CONTAINER` is the ID that `crictl ps` prints, and `PID` the number that `crictl inspect` shows.

`crictl` talks to the container runtime directly, so it works when the API server does not. Its changes are not coordinated with the kubelet, so look and do not create or delete.

## What to save

| Evidence | From |
|---|---|
| State and reason | `kubectl get pod -o yaml` |
| Logs, current and previous | `kubectl logs` |
| Memory and CPU events | `memory.events`, `cpu.stat` |
| Sockets | `ss -tanp` in the network namespace |
| Threads and where they wait | `/proc/<pid>/task/*/status`, a runtime thread dump |
| Kernel messages | `dmesg -T` on the node |

To keep a pod for study, change the label its Service selects. Traffic stops, a new pod is created, and the old one is still there.

## Access is a risk too

Permission to add ephemeral containers is permission to run code next to your data. It is a separate subresource, `pods/ephemeralcontainers`, so grant it on purpose, keep it time limited and record who used it. A node debug pod with the `sysadmin` profile is effectively root on the node.

```size
small: SSH, docker exec and a written list of what to copy before restarting.
medium: A maintained debug image, a short runbook for capturing state, and RBAC that lets the on-call person use it.
large: Break-glass access that expires and is audited, automatic capture on crash and OOM, and no routine shell access to nodes.
```

## Where it goes wrong

A debug container shares the pod's memory and CPU fate. A heavy tool in a pod near its limit can push it over. Heap dumps need as much disk or memory again, and pause the process.

A packet capture or core dump contains customer data. Store it like customer data and delete it.

## When to skip it

If many users are being harmed and a rollback is available and safe, roll back first. Keep one bad instance aside and investigate afterwards.
