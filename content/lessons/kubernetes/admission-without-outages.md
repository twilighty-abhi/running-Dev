---
title: A webhook that fails closed makes its downtime your cluster's downtime
summary: Put policy in the write path without giving one small service the power to stop every change.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [admission webhook, failurePolicy, ValidatingAdmissionPolicy, CEL, MutatingAdmissionPolicy, fail open, fail closed]
models: [blast-radius, one-way-door]
check:
  - q: Your policy webhook's pods are all gone, its policy is Fail and it matches every pod. What happens when their Deployment tries to replace them?
    options: ["They start normally", "Their creation is refused too", "The policy is skipped for them", "The API server restarts them"]
    answer: 1
    why: Creating the replacement pods calls the webhook that has no pods. Only a person removing or narrowing the configuration breaks the circle.
  - q: You want to require memory requests on every Deployment. What adds the least risk?
    options: ["A validating webhook with three replicas", "A ValidatingAdmissionPolicy", "A CronJob that deletes offenders", "A wiki page"]
    answer: 1
    why: The policy runs inside the API server, so there is no service to be down and no network call to time out.
  - q: A webhook has failurePolicy Ignore and is down for a day. What is true?
    options: ["All writes it matched were refused", "Writes passed without the check", "Writes queued until it returned", "The check ran later"]
    answer: 1
    why: Ignore keeps the cluster usable and drops enforcement silently. Alert on it, or you will not know.
sources:
  - title: "Kubernetes documentation: Dynamic admission control"
    url: https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/
    note: failurePolicy default, timeout range, match conditions
  - title: "Kubernetes documentation: Admission webhook good practices"
    url: https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/
    note: Latency, availability and loops
  - title: "Kubernetes documentation: Validating admission policy"
    url: https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/
    note: In-process CEL validation and validation actions
  - title: "Kubernetes 1.36 release announcement"
    url: https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/
    note: Mutating admission policies stable
---
Admission is the point where the cluster asks "may this be written?". Add a webhook and the answer depends on a service of yours, over the network, for every matching create or update. Choose what happens when that service does not answer, because one day it will not.

```predict
q: A webhook for pod creation is configured with no failurePolicy set. Its service is deleted. What happens to new pods?
options: ["They are created without the check", "They are refused", "They wait as Pending", "Only pods in that namespace fail"]
answer: 1
why: The default is Fail, which refuses the request.
```

## What it looks like

On a test cluster, with a webhook pointing at a service that did not exist, creating a pod returned:

```text
Error from server (InternalError): Internal error occurred: failed calling webhook
"policy.tiffin.example": failed to call webhook: Post
"https://policy.tiffin.svc:443/validate?timeout=3s": service "policy" not found
```

The quiet part matters more. Running apps looked fine. A deleted pod could not be replaced, and the Deployment sat at three of four with that error on its ReplicaSet. A broken webhook is an outage that waits for the next restart, drain or scale up.

## Prefer no webhook

**ValidatingAdmissionPolicy** evaluates CEL expressions inside the API server. No pods, no certificates, no network.

```yaml kubernetes title="require-memory-request.yaml"
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: { name: require-memory-request }
spec:
  matchConstraints:
    resourceRules:
      - { apiGroups: [apps], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [deployments] }
  validations:
    - expression: >-
        object.spec.template.spec.containers.all(c,
        has(c.resources) && has(c.resources.requests) && 'memory' in c.resources.requests)
      message: every container needs a memory request
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: { name: require-memory-request }
spec:
  policyName: require-memory-request
  validationActions: [Warn, Audit] # switch to [Deny] once clean
```

For defaults that change objects, **MutatingAdmissionPolicy** has been stable since 1.36. Keep webhooks for logic that needs outside data, such as verifying an image signature.

## If you must run a webhook

- Match as little as possible. Name resources and operations, and use `matchConditions` to skip the rest.
- Exclude `kube-system` and the webhook's own namespace, so it can always be repaired.
- Set `timeoutSeconds` to a few seconds. The allowed range is 1 to 30.
- Run at least two replicas on separate nodes, with a disruption budget and a high priority class.
- Decide `Fail` or `Ignore` per webhook. A security control may be worth blocking for. A label injector is not.
- Make mutations safe to run twice, and check that no other controller undoes them, or the two will loop.

The break glass step is one command. Keep it in the runbook, with who may use it:

```bash
kubectl delete validatingwebhookconfiguration policy.tiffin.example
```

It turns enforcement off, so restore it and check what got in meanwhile.

```size
small: No custom webhooks. Pod Security labels and one or two CEL policies cover what you need.
medium: CEL for your own rules. For each webhook that came with an add-on, read its failurePolicy and scope, and know how to remove it.
large: Treat admission as a tier one service, with latency and error alerts, load tests, staged rollout of new policy from Warn to Deny, and a rehearsed recovery from a dead webhook.
```

## Where it still bites

Add-ons install webhooks you did not write, sometimes matching everything. A slow webhook does not fail loudly; it adds its delay to every matching write. And a policy switched to Deny blocks updates to old objects that already break it, including the update made to fix an incident. Audit first.

## When to ignore it

If only a pipeline you control writes to the cluster, check manifests there. Admission is for when the cluster has more than one way in.
