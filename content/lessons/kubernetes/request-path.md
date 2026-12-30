---
title: The error code tells you which gate stopped the request
summary: Trace a write through the API server, and stop one noisy client from starving everyone else.
level: expert
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [authentication, authorization, RBAC, admission, APF, watch cache, 429, server-side apply]
models: [follow-one-request]
check:
  - q: A deploy job gets 403 Forbidden with "cannot create resource deployments". Which gate refused it?
    options: ["Authentication", "Authorization", "Schema validation", "Priority and fairness"]
    answer: 1
    why: The caller was identified, or it would be 401, and then lacked permission. Fix the role binding, not the token.
  - q: A new node agent lists every pod in the cluster once a minute from each of 400 nodes. Which request is most dangerous about it?
    options: ["A watch on pods of its own node", "The full list, multiplied by node count", "Its health check", "Its leader election"]
    answer: 1
    why: A full list is expensive to build and send, and the number of callers grows with the cluster. A watch filtered to one node costs a small fraction.
  - q: A GitOps sync resets a Deployment to 3 replicas while the autoscaler wants 9. What is the fix?
    options: ["Remove replicas from the manifest", "Sync more often", "Raise the autoscaler maximum", "Force conflicts on every apply"]
    answer: 0
    why: Two owners are writing one field. Leave the field to the autoscaler. Forcing conflicts would make the reset certain.
sources:
  - title: "Kubernetes documentation: Controlling access to the API"
    url: https://kubernetes.io/docs/concepts/security/controlling-access/
    note: Authentication, authorization, admission and their error codes
  - title: "Kubernetes documentation: API Priority and Fairness"
    url: https://kubernetes.io/docs/concepts/cluster-administration/flow-control/
    note: FlowSchemas, priority levels, seats, 429, system:masters exemption, metrics
  - title: "Kubernetes blog: Consistent reads from cache (1.31)"
    url: https://kubernetes.io/blog/2024/08/15/consistent-read-from-cache-beta/
    note: Watch cache freshness and the measured savings at 5,000 nodes
  - title: "Kubernetes documentation: Server-side apply"
    url: https://kubernetes.io/docs/reference/using-api/server-side-apply/
    note: Field managers and conflicts
---
Every change to a cluster goes through one server, in a fixed order of checks. When something is refused or slow, the order narrows the search before you open a log.

```predict
q: Your script gets HTTP 429 from the API server. What happened?
options: ["Your token expired", "A role binding is missing", "The server is limiting how much it does for your kind of request", "The object changed since you read it"]
answer: 2
why: 429 means too many requests. Priority and fairness rejected or could not queue it. 401 is a bad token, 403 is permissions and 409 is a version conflict.
```

## The order of gates

1. **Authentication.** Certificate or token becomes a user name and groups. Failure is `401`.
2. **Priority and fairness.** The request is classified and may wait. Refusal is `429`.
3. **Authorization.** Usually RBAC, which only grants. There is no deny rule. Failure is `403`.
4. **Mutating admission.** Built-in plugins, policies and webhooks may change the object.
5. **Schema validation.** Unknown or wrong fields are refused.
6. **Validating admission.** Quota, Pod Security, CEL policies and webhooks may refuse it.
7. **Storage.** Written to etcd, only if the version still matches. Otherwise `409`.

Reads skip admission. A policy that checks writes cannot hide data; that is RBAC's job.

A request that hangs and then fails with "failed calling webhook" is stuck at 4 or 6, waiting for a service that may be yours. See [admission without outages](/learn/kubernetes/admission-without-outages).

## Reads are where the load is

The server keeps a **watch cache**, an in-memory copy of objects fed from etcd, and serves watches and most reads from it. Since 1.31 it can answer even fully fresh reads from memory, after confirming with etcd that the cache has caught up. In 5,000 node tests that cut API server CPU by 30% and etcd CPU by 25%.

A watch is cheap: you receive changes. A list is not: the server builds the whole answer. Label selectors reduce what is sent more than what is examined. So the expensive mistake is a per node agent that lists everything. Its cost is list size times node count, and both grow together.

In December 2024 a telemetry service at OpenAI did something of this shape, and [took down the control planes of large clusters](/replays/openai-december-2024).

## Keeping one client from starving the rest

API Priority and Fairness sorts requests with **FlowSchemas** into **priority levels**, each with its own share of concurrency and its own queues. A level under pressure queues or rejects without draining the others. Large lists occupy several "seats".

```bash
kubectl get flowschemas
kubectl get --raw /metrics | grep apiserver_flowcontrol_rejected_requests_total
```

Give each serious controller its own service account, so limits and logs can tell it apart. One warning: requests from the `system:masters` group are exempt. A runaway script using the admin kubeconfig is not held back at all.

This protects against volume. It does not make one costly request cheap.

## Two writers, one field

With server-side apply, the server records which **field manager** owns each field. Set a field someone else owns to a different value and you get a refusal. After a `kubectl scale`, applying a manifest that still says 3 replicas produced:

```text
error: Apply failed with 1 conflict: conflict with "kubectl" with subresource
"scale" using apps/v1: .spec.replicas
```

That message is a gift. It names the other writer. Remove the field from your manifest, or agree who owns it. `--force-conflicts` takes ownership, which is right for a deliberate handover and wrong as a habit.

```size
small: Give CI its own account with rights to one namespace, not the admin kubeconfig. Nothing else here needs your attention yet.
medium: Watch request latency and 429s on the API server. Turn on audit logging for writes, so "who changed this" has an answer.
large: Define priority levels for your own controllers, review every per node agent for list calls before rollout, and test it at full node count, because small staging clusters hide this completely.
```

## Where it still bites

A client that ignores `Retry-After` and retries at once makes a 429 worse. Watch history is limited, about five minutes by default, so a client that reconnects too late receives `410 Gone` and must list again. A thousand of them doing so together, after an API server restart, is its own load spike.

## When to ignore it

On a managed cluster with a handful of services you will never tune priority levels, and should not. Learn the status codes and stop there.
