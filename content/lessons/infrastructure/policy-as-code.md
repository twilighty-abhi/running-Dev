---
title: A policy that switches on in enforce mode teaches people to go round it
summary: Decide where each rule is enforced, write it in the smallest tool that can hold it, and roll it out without a revolt.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [policy as code, admission control, OPA, Rego, Gatekeeper, Kyverno, CEL, conftest, ValidatingAdmissionPolicy]
models: [blast-radius, chestertons-fence]
check:
  - q: A CI job scans Terraform for public buckets. Engineers can also apply from their laptops. What is the rule worth?
    options: ["It fully prevents public buckets", "It is advice, because there is a way past it", "It is worthless", "It protects production only"]
    answer: 1
    why: An early check gives fast feedback. Control needs a place nobody can skip, such as the cloud's organisation policy or admission in the cluster.
  - q: You want to require memory limits, and 300 running workloads have none. What do you do first?
    options: ["Deny them from today", "Run the rule in warn or audit mode and count violations", "Delete the workloads", "Write an exception for all of them for ever"]
    answer: 1
    why: Measure, fix the templates and defaults, then enforce. Denying at once blocks urgent deploys of the very services you wanted to protect.
  - q: An admission webhook with failurePolicy Fail runs inside the cluster and matches its own namespace. Its pods die. What can happen?
    options: ["Nothing, the cluster restarts it", "Its replacement pods are refused", "The last policy results are reused", "The API server skips it for a while"]
    answer: 1
    why: Creating the pod needs the webhook that the pod provides. Exclude system and policy namespaces, or keep simple rules inside the API server with CEL.
sources:
  - title: "Kubernetes: Validating Admission Policy"
    url: https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/
    note: Stable since 1.30, CEL, bindings and the Deny, Warn and Audit actions
  - title: "Kubernetes: Mutating Admission Policy"
    url: https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/
    note: Stable since 1.36
  - title: "Kubernetes: Admission webhook good practices"
    url: https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/
    note: Scope webhooks narrowly and avoid self-deadlock
  - title: "Gatekeeper: Handling constraint violations"
    url: https://open-policy-agent.github.io/gatekeeper/website/docs/violations/
    note: The dryrun, warn and deny enforcement actions
  - title: "Kyverno: ValidatingPolicy"
    url: https://kyverno.io/docs/policy-types/validating-policy/
    note: CEL policies with Audit and Deny actions
  - title: "Conftest"
    url: https://www.conftest.dev/
    note: Rego tests over structured files, including Terraform
---
A rule written in a wiki is followed by the people who read the wiki. A rule written as code is followed by everyone, which is why a wrong or sudden one hurts so much. The engineering is mostly in where it runs and how it arrives.

```predict
q: A new rule blocks images without a pinned digest. You enable it in deny mode on Monday. What is the likely first effect?
options: ["Every workload is restarted at once", "An existing service cannot be deployed", "Running pods with tags are deleted"]
answer: 1
why: Admission checks requests, not what already runs. The violation surfaces at the next create or update, often in the middle of something urgent.
```

## Where to enforce

| Place | Feedback | Can it be skipped? |
|---|---|---|
| Editor and pre-commit | Seconds | Yes |
| CI on the files or the plan | Minutes | Yes, by applying another way |
| Cluster admission | At deploy | Not by anyone using the API |
| Cloud organisation policy | At the API call | Not by the account |
| Scheduled audit | After the fact | It only reports |

Use two: an early one so people learn kindly, and a late one that actually holds.

## Pick the smallest tool

For Kubernetes, start with the built-in ValidatingAdmissionPolicy. Rules are CEL expressions evaluated inside the API server, so there is no webhook to run or to fail.

```yaml kubernetes title="require-limits.yaml"
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: { name: require-memory-limits }
spec:
  matchConstraints:
    resourceRules:
      - { apiGroups: ["apps"], apiVersions: ["v1"], operations: ["CREATE", "UPDATE"], resources: ["deployments"] }
  validations:
    - expression: "object.spec.template.spec.containers.all(c, has(c.resources) && has(c.resources.limits) && 'memory' in c.resources.limits)"
      message: "Every container needs resources.limits.memory. See the service template."
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: { name: require-memory-limits }
spec:
  policyName: require-memory-limits
  validationActions: ["Warn", "Audit"]
```

Change `Warn` and `Audit` to `Deny` when the count reaches zero. MutatingAdmissionPolicy, stable since 1.36, fills in defaults the same way.

Reach for **Kyverno** when you need to generate objects, verify image signatures or keep policy reports, and for **Gatekeeper** or plain OPA when you already write Rego or want one language across systems. Kyverno can deny or audit; Gatekeeper has `dryrun`, `warn` and `deny`.

For infrastructure, check the plan, where intent is visible. With conftest, on the output of `tofu show -json tfplan`:

```text
package main

stateful := {"aws_db_instance", "aws_s3_bucket", "aws_ebs_volume"}

deny contains msg if {
  change := input.resource_changes[_]
  change.type in stateful
  "delete" in change.change.actions
  msg := sprintf("%s would be deleted: needs an approved exception", [change.address])
}
```

It catches replacements too, because a replacement includes a delete.

## Rolling out

1. Run in audit mode and publish the count by team.
2. Fix the templates and defaults, so new work passes without thinking.
3. Warn, with a message that says how to fix it.
4. Deny on a date announced in advance.
5. Allow exceptions as code, with an owner and an expiry.

```size
small: No policy engine. The cloud's own blocks on public storage, and a linter or scanner in CI.
medium: A handful of built-in admission policies, organisation-level guardrails on the cloud account and a plan check for deletes of data.
large: A policy repository with tests, staged rollout per cluster, exceptions that expire and a team that answers when a rule is wrong.
```

## Where it still bites

Policies test what you thought of. They do not make a design safe, and a green check invites people to stop looking.

A webhook is a production service on your deploy path. Scope it narrowly, exclude system namespaces, and know how to remove it at 3 a.m.

Scanners are software with access too. A malicious Trivy release and hijacked action tags in March 2026 stole credentials from pipelines. Pin by commit hash and give scanners nothing to steal. See [your pipeline is production](/learn/security/your-pipeline-is-production).

## When to ignore this lesson

A team of four that reviews each other's changes does not need a policy engine. Turn on the cloud's safe defaults and add rules when the same mistake happens twice.
