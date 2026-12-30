---
title: GitOps makes Git the thing that wins every argument
summary: Decide whether a reconciling agent suits you, how to promote between environments and how to override it safely.
level: design
minutes: 9
verified: 2026-12-31
applies: Argo CD (stable documentation, December 2026)
terms: [GitOps, reconcile loop, drift, self-heal, prune, break-glass, promotion]
models: [what-changed, static-stability]
check:
  - q: Argo CD has self-heal on. During an incident you raise the replica count with kubectl. What happens?
    options: ["It stays until the next release", "It is reverted to what Git says", "Argo CD commits your change to Git", "The application is deleted"]
    answer: 1
    why: Self-heal treats your change as drift. Change Git, or pause automated sync first and put the change in Git before resuming.
  - q: An autoscaler owns the replica count, and your manifest also sets it. What do you do?
    options: ["Turn GitOps off", "Stop declaring replicas, or tell the tool to ignore that field", "Run the autoscaler less often", "Commit the live number every minute"]
    answer: 1
    why: Two controllers writing one field will fight for ever. Give each field one owner.
  - q: Why keep one folder per environment rather than one branch per environment?
    options: ["Folders sync faster", "A merge can carry settings you did not mean to", "Git limits the number of branches", "Branches cannot hold YAML"]
    answer: 1
    why: Promotion by merge takes everything on the branch, including settings meant to differ. Copying a version file promotes only that.
sources:
  - title: "OpenGitOps: GitOps Principles 1.0.0"
    url: https://opengitops.dev/
    note: Declarative, versioned and immutable, pulled automatically, continuously reconciled
  - title: "Argo CD: Automated Sync Policy"
    url: https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/
    note: prune and self-heal behaviour, their defaults, reconcile interval and rollback limits
  - title: "Argo CD: Diffing customization"
    url: https://argo-cd.readthedocs.io/en/stable/user-guide/diffing/
    note: ignoreDifferences for fields owned by others
  - title: "Argo CD: Secret management"
    url: https://argo-cd.readthedocs.io/en/stable/operator-manual/secret-management/
    note: Why secrets should be populated on the destination cluster
  - title: "Kostis Kapelonis: How to model your GitOps environments"
    url: https://octopus.com/blog/how-to-model-your-gitops-environments
    note: Folders per environment and promotion by copying files
---
In a push pipeline, CI holds the keys to the cluster and runs `kubectl apply`. After that, anyone can change anything, and Git slowly becomes a story about how production used to look.

GitOps turns it round. An agent inside the environment pulls the declared state and keeps applying it. The price is that your emergency edit is now drift, and drift gets removed.

```predict
q: Someone deletes a Service by hand in a cluster managed by Argo CD with automated sync and self-heal. What happens?
options: ["It stays deleted until the next commit", "It is recreated from Git within minutes or less", "Argo CD deletes the Deployment too", "The Git file is removed"]
answer: 1
why: The agent compares live state with Git, sees something missing and applies it. No commit is needed, because Git never changed.
```

## The loop

The OpenGitOps principles are short: desired state is declarative, versioned and immutable, pulled automatically, and continuously reconciled. An agent reads, compares, applies and repeats.

```yaml title="api.yaml"
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata: { name: api-prod, namespace: argocd }
spec:
  project: default
  source:
    repoURL: https://github.com/example/tiffin-config.git
    targetRevision: main
    path: envs/prod/api
  destination: { server: https://kubernetes.default.svc, namespace: api }
  syncPolicy:
    automated: { prune: true, selfHeal: true }
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers: [/spec/replicas]
```

Both switches under `automated` are off unless you set them. Without `prune`, deleting a file leaves the object running. Without `selfHeal`, hand edits survive until something else triggers a sync. By default Argo CD checks Git about every two minutes, plus some jitter.

The `ignoreDifferences` block leaves the replica count to an autoscaler.

## Layout and promotion

Keep application code and environment config apart, usually in two repositories, so that a config change does not rebuild the app and CI cannot quietly edit production.

Use one folder per environment on one branch: `envs/staging/`, `envs/prod/`. Promotion copies the image digest from one folder to the next in a pull request, which is a reviewable record of what moved. A reconciler applies what it is given. It does not decide when staging is good enough, so something of yours must open that pull request.

Never commit plain secrets. Argo CD's documentation recommends populating them on the destination cluster, with a secrets operator, and warns against injecting them while manifests are generated.

## Break glass on purpose

Write this down before the incident:

1. Turn off automated sync for that one application.
2. Make the change.
3. Commit the same change to Git.
4. Turn sync back on and confirm there is no difference.

Also know the rollback path. Argo CD will not roll back an application while automated sync is enabled, so the normal way back is `git revert`, which keeps history honest.

If the application is generated by an ApplicationSet, editing its sync setting has no effect. Practise the real steps once.

```size
small: One server and a deploy script is fine. A reconciler is another system to run and understand.
medium: One cluster, one config repository, folders per environment, automated sync, and the break-glass steps in the runbook.
large: Generate applications per cluster and roll changes across them in groups, because one template edit can reach every cluster at once. That is [a config deploy](/learn/safe-delivery/config-is-a-deploy).
```

## Where it still bites

"Merged" is not "running". The sync can fail, and health can fail after it succeeds. Alert on applications that stay out of sync or unhealthy.

Ordering is harder than in a script. Databases before apps, or a resource type before the objects that use it, needs explicit ordering or retries.

Whoever can write to the config repository can write to the cluster. Protect that branch as you protect production.

The model fits things that can be safely reapplied. Database schema changes and one-off jobs do not fit comfortably.

## When to ignore this lesson

If you do not run a platform with a declarative API, the pieces are not there to reconcile. Keeping deploy scripts and config in Git already gives you most of the audit trail. Add the agent when drift or cluster credentials in CI have become real problems.
