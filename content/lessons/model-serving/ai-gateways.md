---
title: An AI gateway is worth its risk when you treat it as your most sensitive service
summary: Decide whether you need a gateway, and set limits, fallbacks, budgets and caching that fail safely.
level: design
minutes: 10
verified: 2026-12-31
applies: LiteLLM, Agent Router (formerly Envoy AI Gateway)
terms: [AI gateway, token rate limit, fallback, budget, semantic caching]
models: [blast-radius, count-the-pagers]
check:
  - q: Why is a requests-per-minute limit not enough for a language model API?
    options: ["Requests cannot be counted", "One request can cost a thousand times another", "Models ignore limits", "Minutes are too long"]
    answer: 1
    why: Cost and capacity follow tokens. Limit tokens as well as requests.
  - q: Your gateway stores every provider API key and was installed with the tag latest. What is the main danger?
    options: ["Image pulls get slower at each release restart", "A bad release reaches you at the next restart with all the keys in reach", "Higher token prices", "Less caching"]
    answer: 1
    why: This happened to LiteLLM's images in October 2026. Pin by digest and adopt releases after a delay.
  - q: Two users ask almost identical questions about their own refunds. What can a semantic cache do wrong?
    options: ["Refuse both", "Give the second user the first user's answer", "Charge the second user twice as much", "Lengthen the prompt"]
    answer: 1
    why: Similar is not the same. Without the user in the cache key, it serves one person's answer to another.
sources:
  - title: "LiteLLM: Fallbacks"
    url: https://docs.litellm.ai/docs/proxy/reliability
    note: Retries, then fallback to another model group
  - title: "LiteLLM: Virtual keys"
    url: https://docs.litellm.ai/docs/proxy/virtual_keys
    note: Per-key budgets and token and request limits
  - title: "LiteLLM: Caching"
    url: https://docs.litellm.ai/docs/proxy/caching
    note: Exact and semantic caches and their trade-off
  - title: "Datadog: LiteLLM compromised on PyPI"
    url: https://securitylabs.datadoghq.com/articles/litellm-compromised-pypi-teampcp-supply-chain-campaign/
    note: Malicious versions 1.82.7 and 1.82.8, 24 March 2026
  - title: "Help Net Security: LiteLLM compromised again"
    url: https://www.helpnetsecurity.com/2026/10/22/litellm-compromised-supply-chain-attack-pypi-docker/
    note: Version 1.107.0 on PyPI and Docker tags, 21 October 2026
  - title: "Agent Router blog"
    url: https://theagentrouter.ai/blog/
    note: Envoy AI Gateway became Agent Router under the Agentic AI Foundation
  - title: "Uber: GenAI Gateway"
    url: https://www.uber.com/blog/genai-gateway/
    note: One internal API over many models, with PII redaction and its cost
---
An **AI gateway** is a proxy between your applications and the models, hosted or your own. It puts keys, limits, fallbacks and cost records in one place. It also puts every key and every prompt in one place.

```predict
q: A gateway retries a failed call twice, the application library retries twice, and the client retries twice. The provider is overloaded. How many attempts can one user action produce?
options: ["3", "7", "9", "27"]
answer: 3
why: Each layer makes up to 3 attempts, and they multiply, 3 x 3 x 3. Retry in one place.
```

## What it should do

- **Identity.** Each application gets its own key to the gateway. Provider keys stay inside.
- **Limits in tokens** as well as requests, per key, plus a maximum output length.
- **Budgets** that stop or alert before the invoice does.
- **Timeouts** for streams: time to first token, longest silence between tokens, total.
- **Fallbacks** to another model or provider.
- **Records:** model, version, token counts, latency and cost per team.

```yaml
model_list:
  - model_name: support
    litellm_params: { model: openai/primary-model, api_key: os.environ/PRIMARY_KEY }
  - model_name: support-backup
    litellm_params: { model: anthropic/backup-model, api_key: os.environ/BACKUP_KEY }
router_settings:
  num_retries: 1
  fallbacks: [{ support: [support-backup] }]
```

A fallback is a different product. It reads your prompt differently and may format tool calls differently. Run your [evals](/learn/model-serving/evals-as-gates) against it, check its rate limit can take your full load, and exercise it, or you will first test it during an outage.

## Caching

An **exact** cache returns a stored answer for an identical request. It is safe when the key includes model, prompt version, settings and tenant. A **semantic** cache returns a stored answer for a similar question. LiteLLM's own documentation says it suits single-shot prompts and goes badly wrong on agent traffic. Use it only for public, low-stakes questions, and log what it matched.

## The risk you are adding

The gateway is on every request path, and it holds every credential. LiteLLM was compromised twice in 2026: two malicious PyPI versions in March, then a bad release in October that the Docker `latest` tag also served for some hours. Anyone on a pinned digest was not exposed by a new pull.

So: pin by digest or hash, wait a few days before upgrading, allow outbound traffic only to your providers, keep the admin interface off the internet, run two or more copies, and know how applications would call a provider directly if it died. The same applies to any gateway, whether LiteLLM, Agent Router or your own. Uber built its own in Go and reports that redacting personal data there cost latency and answer quality.

```size
small: No gateway. Call the provider from one module in your code, with a timeout, a retry limit and a spending cap set at the provider.
medium: A gateway once several services or teams call models. Per-team keys and budgets, one tested fallback.
large: A highly available gateway tier with its own objectives, load tests, per-tenant token quotas, and security review of every upgrade.
```

## Where it bites

A gateway hides which model answered. After a fallback, quality complaints look random unless every response records the model that served it.

It also turns one provider's error into yours if it queues too eagerly. Bound the queue and reject early.

## When to skip it

One application and one provider need a well-written client, not another service. If your platform's API gateway can already do keys and token limits, extend it before adding a second one. More on provider failure in [this decision](/incidents/the-provider-is-down).
