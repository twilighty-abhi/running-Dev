---
title: A cluster is ready when you have broken it on purpose
summary: Review a cluster against evidence before real traffic, and refuse the ticks you cannot demonstrate.
level: operate
minutes: 8
verified: 2026-12-31
terms: [production readiness, game day, cluster review, runbook]
models: [make-it-visible, chestertons-fence]
check:
  - q: A review asks "are etcd snapshots taken?" and the answer is yes. What is the better question?
    options: ["How large are the files, and how fast do they grow", "When did we last restore one, and how long did it take", "Which tool makes them, and on what schedule", "Who wrote the job, and where is its code"]
    answer: 1
    why: Taking a file proves a job ran. Only a restore proves it is usable and tells you the recovery time.
  - q: Which gap should block launch for a shop taking payments?
    options: ["No service mesh between the services", "No restore test and no alert for an unreachable API", "Only one dashboard for the whole shop", "No custom scheduler for the payment pods"]
    answer: 1
    why: Both are about noticing and recovering. The others are features that can come later.
  - q: Why run the node failure test with real load?
    options: ["It finishes the test in less time", "Idle clusters always have room, so capacity problems stay hidden", "It costs less than running a test cluster", "Tests cannot begin until traffic arrives"]
    answer: 1
    why: Rescheduling, retries and headroom only matter when the other nodes are busy.
sources:
  - title: "Kubernetes: Considerations for large clusters"
    url: https://kubernetes.io/docs/setup/best-practices/cluster-large/
    note: Control plane per zone, system priority classes for essential add-ons
  - title: "Kubernetes: Disruption budgets"
    url: https://kubernetes.io/docs/tasks/run-application/configure-pdb/
    note: Budgets and voluntary disruption
  - title: "Jetstack: a webhook outage on GKE"
    url: https://jetstack-website.pages.dev/blog/gke-webhook-outage
    note: Scoping webhooks and probing them
---
Checklists get ticked. "Monitoring: yes." "Backups: yes." Six weeks later the backup job has been failing and the alert goes to a mailbox nobody reads. For each line below, ask for a demonstration or a dated record. No evidence, no tick.

```predict
q: A cluster passes every item on a written checklist. You switch off one worker under load and checkout fails for six minutes. What was the checklist missing?
options: ["A line that asks how many workers there are", "A test of behaviour, since settings do not show how they combine", "A control plane with more CPU and memory", "A second monitoring tool beside the first"]
answer: 1
why: Replicas, spreading, budgets, probes and headroom each look fine alone. Only the test shows the result.
```

## The review

| Area | Show me |
|---|---|
| Control plane | Which failure domains it survives, and the [API address](/learn/clusters/one-address-for-the-api) after one node is off |
| Restore | The date and duration of the last [restore](/learn/clusters/backups-that-restore) |
| Certificates | Days to expiry, and the alert that fires at 30 |
| Upgrades | The next one, scheduled, and the version's end of support |
| Capacity | Pods rescheduled with one node or zone gone |
| Workloads | Requests set, two replicas, spread constraints, budgets that allow one eviction |
| Guard rails | Quotas, network policy, Pod Security, no everyday cluster-admin |
| Webhooks | Narrow scope, short timeout, a deliberate fail open or closed |
| Signals | Alerts for API, DNS, node, disk and certificate trouble that reach a person |
| Break glass | Access that works when single sign-on and DNS do not |

## Break it

Do these in one afternoon, with synthetic traffic running and someone timing:

1. Switch off a worker.
2. Switch off a control plane node.
3. Delete a namespace in a test copy and restore it.
4. Make DNS unavailable to one app.
5. Block the registry and reschedule a pod.
6. Drain a node with the budgets as they stand.

Before each, write what you expect. The surprises are the findings. [Chaos with a hypothesis](/learn/observability/chaos-with-a-hypothesis) explains the method.

Also run one query that catches the commonest trap, budgets that allow no disruption:

```bash
kubectl get pdb -A
```

Any row with 0 under allowed disruptions will stop your next drain.

## Deciding

Sort gaps into three piles. **Blocks launch:** you cannot recover, or cannot notice. **Due within a month:** has an owner and a date. **Accepted:** written down with the person who accepted it. An unrecorded gap is the same as an unknown one.

```size
small: For a managed cluster, check five things. A restore tried, expiry known, two replicas, requests set, an external uptime check.
medium: The whole table, half a day of breaking things, repeated after large changes.
large: Turn the checks into policy and automated tests that run against every cluster, and keep human review for new designs.
```

## Where it still bites

A review is a photograph. Clusters change daily, and the backup that restored in March may not in October. Automate what you can and repeat the rest on a calendar. A test also only finds what you thought to break.

## When to ignore this

A cluster for experiments, with nothing anyone would miss, needs none of this. Label it so, and make sure nothing important moves in without the review.
