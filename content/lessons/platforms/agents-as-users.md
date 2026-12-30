---
title: A coding agent is a platform user with fast hands and no memory
summary: Give agents written instructions, fast deterministic checks, a disposable place to work and narrow credentials, and they will help your people too.
level: design
minutes: 9
verified: 2026-12-31
terms: [coding agent, agent sandbox, AGENTS.md, devbox, MCP, agent permissions]
models: [blast-radius, find-the-constraint]
check:
  - q: An agent runs in a disposable environment with no production data and no open network. What does that buy?
    options: ["Code that is correct by construction", "Mistakes stay contained, so it can run unattended", "Much less effort spent on code review", "A faster and cheaper CI pipeline"]
    answer: 1
    why: Containment limits what a wrong action can touch. It says nothing about whether the change is right.
  - q: Your suite fails at random once in twenty runs. What is the likely effect on agent work?
    options: ["None, since agents learn to ignore flakes", "It edits good code to fix failures that are not bugs", "It runs the tests less often to avoid them", "The flake rate falls as it retries the runs"]
    answer: 1
    why: An agent treats a red result as information. A false one sends it editing correct code and burning CI time.
  - q: Which instruction limits an agent most reliably?
    options: ["A prompt that says not to delete anything", "Credentials that cannot delete", "A warning in the README", "A polite system message"]
    answer: 1
    why: Permissions are enforced. Prompts are requests.
sources:
  - title: "Stripe: Minions, part 2"
    url: https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2
    note: Devboxes, tool subsets, local lint, at most two CI rounds and human review
  - title: "Shopify Engineering: Under the river"
    url: https://shopify.engineering/under-the-river
    note: One agent platform, and changes for agents that helped people too
  - title: "AGENTS.md"
    url: https://agents.md/
    note: An open format for instructions to coding agents
  - title: "kubernetes-sigs/agent-sandbox"
    url: https://github.com/kubernetes-sigs/agent-sandbox
    note: Isolated sandboxes on Kubernetes with warm pools
  - title: "DORA 2025 State of AI-assisted Software Development"
    url: https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf
    note: AI amplifies the organisation it lands in, and platform quality changes its effect
---
An agent reads what you wrote, runs what you offer and believes what your checks tell it. It cannot ask the person at the next desk. Everything your platform left unwritten, it will guess.

```predict
q: You give an agent a repository where tests take 40 minutes and setup needs three manual steps. What happens?
options: ["It works about as well as it would anywhere", "It stalls or guesses like a new joiner, but faster", "It rewrites the setup correctly by itself"]
answer: 1
why: The same gaps that slow a new engineer slow an agent, and it can produce a lot of wrong work while slowed.
```

## Four things to provide

**Instructions in the repository.** [AGENTS.md](https://agents.md/) is an open format for this, a README for agents:

```text title="AGENTS.md"
## Commands
- Set up: `make setup`
- Test: `make test` (under 2 minutes)
- Lint: `make lint`

## Rules
- Never edit files under `migrations/` that are already merged.
- New outgoing calls need a timeout.
```

Keep it short, scope rules to the folders they concern, and share the text with humans where you can.

**Fast, deterministic checks** that run locally and in CI. Stripe runs linters on the agent's machine before pushing, allows at most two rounds of CI, then hands the branch to a person.

**A disposable place to work.** Stripe's agents use the same cloud devboxes its engineers do, ready from a warm pool in about 10 seconds, in a test environment without real user data, production access or arbitrary network egress. On Kubernetes, the SIG Apps [agent-sandbox](https://github.com/kubernetes-sigs/agent-sandbox) project offers isolated sandboxes and warm pools.

**Narrow tools and credentials.** Give the agent its own identity, short-lived tokens and only the tools the task needs. Stripe has nearly 500 internal tools behind one server and hands each agent a small subset. See [agents in the pipeline](/learn/security/agents-in-the-pipeline).

## One platform, not one per agent

Shopify describes building sessions, sandboxes, a gateway, a credential proxy, an event log and observability once, then treating each new agent as a profile on top. It reported one in eight merged pull requests as co-authored by its Slack agent, and observed that changes made for agents, such as reproducible environments and written-down knowledge, helped people too.

## Watch where the queue moves

More changes arrive at review, CI and deployment. Those were the slow parts already. Set limits on change size, require a named human owner for each agent change, and track merge rate, revert rate and review wait, not tokens or lines.

DORA's 2025 report calls AI an amplifier of an organisation's strengths and weaknesses. A weak pipeline gets more to be weak with.

```size
small: An instructions file, a test command that works, and no production credentials anywhere the agent runs.
medium: The same setup container for people and agents, a CI budget per change, and review rules by risk.
large: Sandboxes and a tool gateway as platform capabilities, per-agent identity and audit, and dashboards for review queues and reverts.
```

## Where it still bites

A sandbox protects the outside world from a run. It does not protect your codebase from a plausible wrong change that passes weak tests and tired review.

Text the agent reads, such as issues, web pages and logs, can carry instructions meant to misuse its tools. Limit the tools, because the reading cannot be fully filtered.

## When to ignore this lesson

If one developer uses an assistant in their editor and reads every line, their normal setup is enough. Build agent infrastructure when agents run without someone watching.
