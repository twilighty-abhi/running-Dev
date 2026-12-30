---
title: A stuck delete is a controller telling you it has not finished
summary: Delete safely, and unstick a Terminating object without leaking whatever its finalizer was guarding.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.37 and 1.38
terms: [finalizer, owner reference, garbage collection, Terminating, orphan]
models: [chestertons-fence, one-way-door]
check:
  - q: A namespace has been Terminating for an hour. What do you read first?
    options: ["The kubelet log", "The status conditions on the namespace", "The etcd member list", "The scheduler events"]
    answer: 1
    why: The conditions name the resources and finalizers that remain, or say that API discovery failed. Each answer points to a different fix.
  - q: A custom resource is stuck because its operator was uninstalled first. What is the risk of clearing the finalizer by hand?
    options: ["The API server restarts", "The external resource it guarded is left behind", "The namespace is deleted too", "The object comes back on the next apply only"]
    answer: 1
    why: The finalizer existed so that something could be cleaned up, such as a cloud database. Removing it deletes the record and keeps the thing, which you then pay for and forget.
  - q: You want to remove a Deployment object but leave its ReplicaSet and pods running. What do you use?
    options: ["kubectl delete --cascade=orphan", "kubectl delete --force", "kubectl delete --cascade=foreground", "Clear its finalizers"]
    answer: 0
    why: Orphan mode deletes the owner and leaves its dependents. Foreground deletes dependents first, and force is about grace periods.
sources:
  - title: "Kubernetes documentation: Finalizers"
    url: https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/
    note: deletionTimestamp and how finalizers hold an object
  - title: "Kubernetes documentation: Garbage collection"
    url: https://kubernetes.io/docs/concepts/architecture/garbage-collection/
    note: Owner references, foreground, background and orphan deletion, namespace rules
  - title: "Google Kubernetes Engine: Troubleshoot namespaces in the Terminating state"
    url: https://docs.cloud.google.com/kubernetes-engine/docs/troubleshooting/terminating-namespaces
    note: Unavailable APIService and remaining finalizers
---
`kubectl delete` does not delete. It asks. The API server stamps the object with a `deletionTimestamp`, and if the object carries any **finalizer**, it stays until that list is empty. Each finalizer is a promise by some controller to clean up first.

When a delete hangs, the question is who made the promise and why they have not kept it.

```predict
q: You add a finalizer to a ConfigMap and delete it. No controller knows that finalizer. What happens?
options: ["It is deleted after the grace period", "It stays, marked for deletion, for ever", "The API server rejects the delete", "The garbage collector removes the finalizer"]
answer: 1
why: Nothing in Kubernetes times out a finalizer. Only whoever owns it, or a person, removes it.
```

Try it on a test cluster. The delete reports success, and the object is still there:

```text
$ kubectl get configmap held -o yaml
metadata:
  deletionTimestamp: "2026-12-30T22:04:25Z"
  finalizers:
  - example.com/release-disk
```

You cannot take the delete back. You can remove finalizers, but you cannot add new ones or clear the timestamp.

## Two different mechanisms

**Owner references** point from a child to its parent: a pod to its ReplicaSet, a ReplicaSet to its Deployment. The garbage collector removes children whose owners are gone. You choose how:

| Mode | Order |
|---|---|
| Background (default) | Owner goes now, children shortly after |
| `--cascade=foreground` | Owner waits until blocking children are gone |
| `--cascade=orphan` | Owner goes, children stay |

An owner must be in the same namespace as the child, or be cluster-scoped. **Finalizers** are the other mechanism: they delay one object until work outside the API is done, such as detaching a disk or deleting a load balancer.

## The stuck namespace

Deleting a namespace deletes everything in it, so one stuck object holds the whole thing. Read the conditions before touching anything:

```text
$ kubectl get namespace stuck -o jsonpath='{range .status.conditions[*]}{.message}{"\n"}{end}'
All resources successfully discovered
...
Some resources are remaining: configmaps. has 1 resource instances
Some content in the namespace has finalizers remaining: example.com/hold in 1 resource instances
```

If discovery itself failed, look for a broken extension API server:

```bash
kubectl get apiservice | grep False
```

A dead `APIService`, left behind by an uninstalled add-on, stops the namespace controller from listing what it must delete.

## Unsticking, in order

1. Find the finalizer and the controller that owns it.
2. Repair or reinstall that controller, and let it finish.
3. If it cannot be repaired, find the external thing it guarded and clean that up by hand.
4. Only then remove the finalizer.

```bash
kubectl patch configmap held --type=merge -p '{"metadata":{"finalizers":null}}'
```

That command clears every finalizer on the object. It works instantly, which is why people reach for step 4 first and find the orphaned disks on an invoice months later.

Uninstall order prevents most of this: delete the custom resources while the operator is still running, wait, then remove the operator, then the CRDs.

## Force delete is a claim about the world

`kubectl delete pod --force --grace-period=0` removes the record without waiting for the kubelet to confirm that anything stopped. For a StatefulSet pod the documentation is blunt: you are asserting that the old pod will never again make contact. If it is in fact alive, you now have two members with one identity, and possibly two writers on one disk. See [when a node dies](/learn/kubernetes/when-a-node-dies).

```size
small: Delete in reverse order of install. If a throwaway cluster wedges, rebuild it. You should be able to.
medium: Write down which operators create finalizers and what each guards. Make removing a finalizer a reviewed step with the external cleanup noted beside it.
large: Alert on objects with a deletionTimestamp older than an hour. Restrict who may patch finalizers, and give every operator an owner who is paged when its deletes pile up.
```

## Where it still bites

The dangerous case is the delete that is not stuck. Deleting a CRD deletes every object of that type, and with them their owned workloads. Deleting a namespace takes the claims on your data with it, and if a volume's reclaim policy is `Delete`, the disk too. There is no undo and no confirmation prompt. Protect these with permissions and admission policy, and keep manifests and backups that can recreate them.

## When to ignore it

On a disposable test cluster, strip the finalizer or delete the cluster. The care is for objects that stand for real things.
