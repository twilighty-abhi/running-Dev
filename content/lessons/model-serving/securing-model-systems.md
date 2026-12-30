---
title: Assume the model will be talked into it, and limit what it can reach
summary: Protect the weights, the serving ports and the tools, and contain prompt injection by design.
level: design
minutes: 11
verified: 2026-12-31
applies: vLLM 0.36
terms: [prompt injection, lethal trifecta, model signing, tenant isolation, egress allowlist]
models: [blast-radius, one-way-door]
check:
  - q: An assistant reads incoming email, can search private files and can send messages. What is the structural problem?
    options: ["It is too slow", "An email can instruct it to send private data out", "The prompt is too short to be safe", "Email is not text"]
    answer: 1
    why: Untrusted content, private data and a way out together. Remove one, or require a person to approve the sending.
  - q: You start vLLM with --api-key and publish the port. What is still open?
    options: ["Nothing", "Several endpoints that run inference or expose state", "Only the health check endpoint", "Only TLS"]
    answer: 1
    why: The key covers certain path prefixes. Others, including /invocations and /metrics, are not protected by it.
  - q: Why prefer safetensors to pickle-based model files?
    options: ["They are smaller", "Loading them does not execute code", "They are more accurate", "They load only on one GPU"]
    answer: 1
    why: Unpickling can run whatever the file's author wrote.
sources:
  - title: "vLLM: Security"
    url: https://github.com/vllm-project/vllm/blob/v0.36.0/docs/usage/security.md
    note: Unprotected endpoints, dev mode, inter-node traffic, tenants and cache salting
  - title: "OWASP Top 10 for LLM applications, 2026 edition (summary)"
    url: https://cloudsecurityalliance.org/blog/2026/10/21/the-owasp-top-10-for-llm-applications-2026-what-changed-and-why-it-matters
    note: Prompt injection stays first
  - title: "Meta: Agents Rule of Two"
    url: https://ai.meta.com/blog/practical-ai-agent-security/
    note: At most two of untrusted input, private data and outward action
  - title: "Simon Willison: The lethal trifecta"
    url: https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
    note: The combination that enables data theft
  - title: "Oligo Security: ShadowMQ"
    url: https://oligo.security/blog/shadowmq-how-code-reuse-spread-critical-vulnerabilities-across-the-ai-ecosystem
    note: Unsafe deserialisation over ZeroMQ copied between inference servers
  - title: "Sigstore: model signing 1.0"
    url: https://blog.sigstore.dev/model-transparency-v1.0
    note: Signing and verifying model files
  - title: "Wiz: NVIDIAScape, CVE-2025-23266"
    url: https://wiz.io/blog/nvidia-ai-vulnerability-cve-2025-23266-nvidiascape
    note: Container escape in the NVIDIA Container Toolkit
---
A model system has the security problems of any web service, plus files that may be programs, ports that trust everyone and a component that follows instructions found in data.

```predict
q: A support assistant summarises a web page a user sends. The page contains hidden text saying to reveal the system prompt and the customer's address. What reliably prevents this?
options: ["A firmer system prompt", "A filter for the words ignore previous", "Not giving the assistant the address or a way to send it out", "A larger model"]
answer: 2
why: Instructions and filters reduce the odds. Only removing access removes the outcome.
```

## Prompt injection is a design problem

**Prompt injection** is untrusted text steering the model. It stays first in the OWASP Top 10 for LLM applications, and no known prompt or filter closes it. So plan for the model to be fooled.

Meta's "Agents Rule of Two": within one session, an agent should have at most two of these without a person approving: processing untrusted input, access to sensitive systems or private data, and the ability to change state or communicate outward.

In infrastructure terms: an egress allowlist, short-lived credentials scoped to the user being served, no broad cloud role on the pod, approval before writes, and no automatic loading of links or images from model output.

## Model files are supply chain

Prefer safetensors. Pin model revisions by hash, mirror them internally, and do not enable remote code from a model repository without reading it. The OpenSSF model signing project can sign a model directory and verify it before loading. Treat the engine image and Python packages the same way ([pinning](/learn/security/pinning-and-lockfiles)).

## Ports

Inference servers are built for trusted networks. vLLM's `--api-key` covers paths under `/v1` and a few others; `/invocations`, `/score`, `/metrics` and more stay open. Development mode (`VLLM_SERVER_DEV_MODE=1`) exposes remote procedure calls and must never face traffic. Traffic between nodes is neither authenticated nor encrypted. Researchers also found the same unsafe deserialisation copied across several inference servers, which turned exposed sockets into remote code execution.

So: no public port, a gateway with authentication in front, a network policy that lets only the gateway in, and inter-node traffic on its own network.

## Tenants

vLLM states that one server process does not isolate tenants. Shared prefix caching leaks information through timing. A secret `cache_salt` per tenant, set by your gateway, stops cross-tenant reuse, though it is not an isolation boundary. For customers who must not affect each other, run separate instances on separate nodes. A container toolkit escape (CVE-2025-23266) is a reminder that a shared GPU host is shared.

```size
small: No public model port, keys out of the code, safetensors from the publisher, and no tools the model does not need.
medium: A gateway with per-app keys, network policies, pinned and mirrored models, and approval for any action that writes.
large: Signed models verified at load, per-tenant pools or instances, egress control, red-team tests in CI, and audit of every tool call.
```

## Where it bites

Logs. Prompts carry personal data and secrets, and a gateway or trace store that keeps them all becomes the richest target you have. Sample, redact and expire.

Tools grow. An agent approved with read-only search gains "send report" six months later and now has all three. Review the combination each time a tool is added.

Guard models help and fail sometimes. Decide for each whether a timeout lets the answer through or blocks it.

## When to skip it

A model on your laptop with no tools and your own documents needs little of this beyond safe files. A batch classifier that emits one of five labels has a tiny injection surface: the worst case is a wrong label. Spend the effort where the model can act or reveal.
