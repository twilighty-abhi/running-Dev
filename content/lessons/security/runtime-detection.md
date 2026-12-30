---
title: Admission checks what you asked for, so watch what actually runs
summary: Choose a few runtime signals you will act on, contain without destroying evidence and isolate code you do not trust.
level: diagnose
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38, Falco, Tetragon
terms: [runtime security, Falco, Tetragon, gVisor, Kata Containers, container escape, quarantine]
models: [make-it-visible, undo-first]
check:
  - q: A runtime rule would kill any process that opens a shell. You have not measured how often that happens. What do you do?
    options: ["Run it as an alert first and see what legitimately triggers it", "Enforce it, since shells are suspicious", "Disable runtime monitoring", "Apply it to the control plane only"]
    answer: 0
    why: A wrong kill rule is an outage you wrote yourself. Learn the normal behaviour before enforcing.
  - q: A pod is making connections to an unknown address. What should you do first?
    options: ["Delete the pod so it cannot do more harm", "Cut its network, keep it and capture what you need", "Restart the node that it is running on", "Roll out a freshly built image at once"]
    answer: 1
    why: Isolation stops the harm. Deleting destroys the process memory and filesystem you will want to examine.
  - q: You run build jobs submitted by outside users. Why are ordinary containers not enough?
    options: ["They are much slower to start than virtual machines", "They cannot run compilers or other build tools", "They share a kernel, so one flaw can cross the boundary", "They keep no logs after the job has finished"]
    answer: 2
    why: A sandboxed runtime puts another kernel or a virtual machine between the code and the host.
sources:
  - title: "Falco documentation"
    url: https://falco.org/docs/
    note: System call based detection with a rules engine; a CNCF graduated project
  - title: "Falco: Default rules"
    url: https://falco.org/docs/reference/rules/default-rules/
    note: Shipped rules, including contact with the cloud metadata service from a container
  - title: "Tetragon: Enforcement"
    url: https://tetragon.io/docs/concepts/enforcement/
    note: Overriding a call's return value or signalling the process
  - title: "gVisor documentation"
    url: https://gvisor.dev/docs/
    note: An application kernel in user space, with its costs
  - title: "Kata Containers"
    url: https://katacontainers.io/learn/
    note: Pods inside lightweight virtual machines
  - title: "runc advisory GHSA-9493-h29p-rfm2"
    url: https://github.com/opencontainers/runc/security/advisories/GHSA-9493-h29p-rfm2
    note: A container escape fixed in runc 1.2.8 and 1.3.3, November 2025
  - title: "CERT/CC VU#260001: Copy Fail"
    url: https://kb.cert.org/vuls/id/260001
    note: A 2026 Linux kernel privilege escalation usable for container escape
---
Admission control reads a pod spec. It cannot see that the approved container started a shell at 03:00, read its service account token and opened a connection to somewhere new.

Runtime tools can. They are also the easiest security tools to install and then ignore, so choose what you will act on before you turn them on.

```predict
q: A runtime detector produces 300 alerts a day in a small cluster and nobody is assigned to them. What is it worth?
options: ["A lot, because the data exists", "Very little, and it may bury the one that matters", "The same as a tuned one"]
answer: 1
why: A signal nobody reads does not shorten an incident. Fewer rules with an owner beat more rules.
```

## Watch behaviour that has no good reason

**Falco** reads system calls on each node, checks them against rules and alerts. **Tetragon** uses eBPF programs in the kernel and can also enforce, by making a call fail or killing the process.

Good first signals, because a normal web service does none of them:

- a shell starting in a container that serves requests
- a write into a system directory
- a container asking the cloud metadata address for credentials (Falco ships a rule for this)
- an outbound connection to a destination the service has never used
- anything other than your software reading the service account token

Start with detection. Enforce only a handful of precise rules, after you have seen what trips them.

## Contain, then look

Deleting the pod feels decisive and throws away the evidence. Cut it off first:

```yaml kubernetes title="quarantine.yaml"
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: quarantine, namespace: tiffin }
spec:
  podSelector: { matchLabels: { quarantine: "true" } }
  policyTypes: [Ingress, Egress]
```

This only works if nothing else allows the pod's traffic, because policies add up. So change the pod's labels so that no other policy selects it, and add `quarantine=true`. Removing the labels its Service and Deployment select also takes it out of traffic and makes a clean replacement. Then cordon the node, copy logs and files, revoke whatever identity the pod held, and decide whether the node is still trustworthy. Some network plugins keep established connections open, so verify.

## When a container is not a wall

Containers share one kernel. In November 2025 runc fixed escape flaws. In April 2026 the "Copy Fail" kernel bug gave local root and, CERT/CC notes, a route out of containers; one mitigation was a seccomp filter against the socket family it used.

So **node patch time** is a security number. Measure from advisory to the last node restarted.

For code you do not trust, such as tenant workloads, outside pull requests or code an agent wrote, add a second boundary with a `RuntimeClass`:

| Runtime | Boundary | Cost |
| --- | --- | --- |
| gVisor | A kernel written in Go, in user space, answers system calls | Slower system calls, some software incompatible |
| Kata Containers | Each pod in a small virtual machine | More memory, needs virtualisation |

```size
small: Audit logs on, alerts for new administrators and new keys, and patch nodes monthly or faster. Skip the runtime agent.
medium: Falco or Tetragon in detect mode with a few rules that page a person, plus egress rules.
large: Tuned rules with owners, narrow enforcement, sandboxes for untrusted work, and exercises that start from an alert and end with a rebuilt node.
```

## Where it still bites

An intruder using your own application's behaviour looks normal. Reading the database with the application's credential raises no kernel alarm. Watch volumes and access patterns in the data layer too.

The agent runs with deep privilege on every node. It is one more thing to patch, and one more thing whose failure you must notice.

## When to skip it

If you run a handful of services on a managed platform where you cannot reach the node, a runtime agent may not be an option or worth it. Spend on audit logs, egress control and short-lived credentials instead. Those work without watching system calls.
