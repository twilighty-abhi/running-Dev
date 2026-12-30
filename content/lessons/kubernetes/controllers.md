---
title: A good controller does not care which event woke it
summary: Judge a controller or operator by how it behaves after missed events, stale reads and two leaders.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38, client-go and controller-runtime
terms: [reconcile, informer, work queue, leader election, level-triggered, operator]
models: [static-stability]
check:
  - q: Your operator is down for ten minutes while a custom resource changes four times. It starts again. What should happen?
    options: ["It replays the four changes in order", "It reads the current object and acts once on that", "It waits for a fifth change", "It rejects the resource as stale"]
    answer: 1
    why: A level-triggered controller compares current desired state with current actual state. The history does not matter, which is why downtime costs delay and not correctness.
  - q: A controller creates a Job, reconciles again a few milliseconds later, sees no Job in its cache and creates another. What is the sturdiest fix?
    options: ["Sleep for a second after creating", "Give the Job a name derived from the parent", "Raise the number of workers", "Disable the cache for all reads"]
    answer: 1
    why: With a deterministic name the second create fails with already exists, whatever the cache says. A sleep only narrows the window, and removing the cache moves the load to the API server.
  - q: Why is Lease-based leader election not enough to guarantee one writer?
    options: ["The Lease is not stored in etcd", "A paused old leader may still have writes in flight", "Followers can write to the Lease", "The lease duration cannot be changed"]
    answer: 1
    why: The lease does not fence. Versioned writes and idempotent actions are what keep a late write from doing harm.
sources:
  - title: "Kubernetes documentation: Controllers"
    url: https://kubernetes.io/docs/concepts/architecture/controller/
    note: The control loop pattern
  - title: "Kubernetes blog: How the controller-runtime cache actually works"
    url: https://kubernetes.io/blog/2026/07/29/controller-runtime-cache-explained/
    note: Informers, the shared cache, work queue and stale reads
  - title: "client-go: leaderelection package"
    url: https://pkg.go.dev/k8s.io/client-go/tools/leaderelection
    note: No fencing guarantee, and tolerance to clock skew rate
  - title: "controller-runtime: manager options"
    url: https://pkg.go.dev/sigs.k8s.io/controller-runtime/pkg/manager
    note: Lease 15 s, renew deadline 10 s, retry 2 s
  - title: "client-go: workqueue package"
    url: https://pkg.go.dev/k8s.io/client-go/util/workqueue
    note: Deduplication and no concurrent processing of one item
---
Everything that acts in Kubernetes is a loop that reads what is wanted, reads what is there and closes the gap. The good ones give the same result whether they saw every change, one change or none since they last ran. That property is why you can restart half the control plane and carry on.

If you write or install an operator, this is the thing to judge it by.

```predict
q: A controller misses the event that said "replicas changed from 3 to 5". A level-triggered controller will...
options: ["Stay at 3 until the next change", "Reach 5 the next time it reconciles the object", "Fail and need a restart", "Ask the API server for the missed event"]
answer: 1
why: It does not act on the event's content. Whatever wakes it, it reads replicas as 5, counts 3 pods and creates 2.
```

## Level, not edge

An edge-triggered design says "a pod was deleted, create one". Lose that message and the system is wrong for ever. A level-triggered design says "there should be five, there are four, create one". The reconcile function is handed a name, not an event.

```go
func (r *Reconciler) Reconcile(ctx context.Context, req ctrl.Request) (ctrl.Result, error) {
    var app tiffinv1.App
    if err := r.Get(ctx, req.NamespacedName, &app); err != nil {
        return ctrl.Result{}, client.IgnoreNotFound(err)
    }
    // Compare app.Spec with what exists, then create, update or delete.
    // Write app.Status only if it differs from what is there now.
    return ctrl.Result{}, nil
}
```

## The machinery under it

An **informer** lists a resource type once, then watches it, keeping a local copy. A change updates that copy and puts the object's name on a **work queue**. The queue merges duplicates, never gives one name to two workers at once, and retries failures with growing delays. A worker reads from the local copy and writes to the API server. The write comes back through the watch, which closes the loop.

So a hundred changes to one object can become one reconcile. That is a feature.

## The stale read

The local copy lags. The controller writes, is woken again, reads the old state and repeats the action. Three defences, in the order I would reach for them:

1. **Deterministic names.** A child named from its parent cannot be created twice.
2. **Trust the version check.** An update carrying an old `resourceVersion` is refused with a 409. Let the queue retry.
3. **Remember what you asked for** until the cache shows it. The built-in controllers do this; it is more code than it looks.

For anything outside the cluster, such as a cloud load balancer, make the call idempotent with an identifier of your own. Kubernetes cannot protect you there.

The other classic defect is a controller that writes status on every run. The write is a change, the change wakes the controller, and the loop spins, loading the API server with nothing to show. Compare before you write.

## One leader, mostly

Replicas of a controller compete for a Lease object. The holder works, the others wait. In controller-runtime the defaults are a 15 second lease, a 10 second deadline to renew and a retry every 2 seconds, so a crashed leader means a pause of about that order.

The client library says plainly that it does not guarantee a single leader. A process frozen by a long pause can wake and send a write after another has taken over. Versioned writes are the real protection. Kubernetes 1.38 adds an alpha recovery mode for the built-in controller manager that blocks writes instead of exiting when it cannot renew.

## Questions before you install an operator

- What does it do if it is down for an hour? The answer should be "catch up".
- Does it list everything across the cluster, and how often?
- What rights does it hold? Many ask to read every Secret.
- If you delete it, do your objects get stuck? See [deletion](/learn/kubernetes/deletion).

```size
small: Do not write one. A Deployment, a CronJob and a script in your pipeline cover you. Install operators only for things you would otherwise do badly, such as database failover.
medium: Writing one is justified when a person performs the same stateful steps every week. Use a standard framework, run two replicas with leader election and alert on reconcile errors and queue depth.
large: Treat each controller as a production service with a budget for API calls. Use its own service account so limits and audit logs can tell it apart, and test it with an API server that is slow.
```

## Where it still bites

Level-triggered does not mean harmless. A controller that faithfully enforces a wrong desired state will delete the wrong things with great persistence. A selector that matches too much, or an empty list read as "nothing should exist", has removed real resources. Guard destructive steps: refuse to delete more than a few things at once without a human.

## When to ignore it

If the work happens once, such as a data migration, write a Job. A reconcile loop for a task with an end is machinery you will maintain for no return.
