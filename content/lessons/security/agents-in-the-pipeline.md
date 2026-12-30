---
title: Treat an agent in your pipeline as a stranger with a shell
summary: Give an AI agent only the input, tools and credentials you would accept from someone who can steer it.
level: expert
minutes: 10
verified: 2026-12-31
terms: [least agency, AI agent, agentic workflow, safe outputs]
models: [blast-radius, one-way-door]
check:
  - q: An agent labels new issues. It has a shell, and the job holds no secrets but shares a build cache with the release. Is it safe?
    options: ["Yes, there are no secrets in the job", "Yes, labels are harmless", "Only on private repositories with many issues", "No, a steered agent can poison the cache that the release restores"]
    answer: 3
    why: Reach includes anything a later, trusted run will consume. Cline's triage workflow shared its cache with the nightly release.
  - q: Which change most reliably limits what an injected instruction can do?
    options: ["No shell and no write access, only a label from a fixed list", "Telling the model to ignore any instructions found in issues", "Using a larger and better trained model", "Logging every answer the agent gives for later review"]
    answer: 0
    why: A prompt reduces the odds. Removing the capability removes the outcome.
  - q: An agent opens a pull request with 2,000 changed lines. What is the new risk?
    options: ["Git cannot store it", "A tired reviewer approves what they did not read", "The agent cannot run tests", "It must be merged the same day"]
    answer: 1
    why: Review is the control, and volume is what defeats it.
sources:
  - title: "Cline: Post-mortem of the unauthorized CLI publish"
    url: https://cline.bot/blog/post-mortem-unauthorized-cline-cli-npm
    note: A triage agent with shell access, a shared cache and a token that survived rotation
  - title: "Adnan Khan: Clinejection"
    url: https://adnanthekhan.com/posts/clinejection/
    note: The finder's account, including that a different actor abused it
  - title: "Meta: Agents Rule of Two"
    url: https://ai.meta.com/blog/practical-ai-agent-security/
    note: At most two of untrusted input, sensitive access and outward action
  - title: "GitHub: Security architecture of GitHub Agentic Workflows"
    url: https://github.blog/ai-and-ml/generative-ai/under-the-hood-security-architecture-of-github-agentic-workflows/
    note: No secrets for the agent, firewalled egress and writes staged and vetted
  - title: "GitHub changelog: Agentic Workflows generally available"
    url: https://github.blog/changelog/2026-10-28-github-agentic-workflows-generally-available
    note: General availability, October 2026
  - title: "OWASP Top 10 for Agentic Applications for 2026"
    url: https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-for-2026/
    note: A catalogue of agent risks
---
An agent in CI reads text that anyone can write and then does things. A language model cannot be relied on to tell your instructions from instructions inside that text. So assume that whoever can write the input can direct the agent, and design what it can touch.

[Securing model systems](/learn/model-serving/securing-model-systems) covers prompt injection itself and the "Rule of Two". This lesson is about the pipeline.

```predict
q: A workflow lets an AI agent triage issues from anyone, with shell access. Its job has a read-only repository token and no publishing secrets. What is the worst case?
options: ["It applies the wrong label to some of the issues", "Nothing, because every permission it has is read-only", "Its commands reach a later release through shared state"]
answer: 2
why: In Cline's case the workflow ran on the default branch and shared a cache with the nightly release, which did hold publishing tokens.
```

## What happened at Cline

In December 2025 Cline added a workflow in which an agent triaged new issues. Any GitHub user could trigger it, and it could run shell commands. Its own token was limited. A researcher, Adnan Khan, reported that an issue could steer the agent, and that code running there could poison the cache the release workflows restored.

The report sat until he published it on 9 February 2026. Cline removed the workflow and rotated credentials, but the wrong npm token was deleted and the exposed one stayed live. On 17 February someone published `cline@2.3.0` with an added install script. It was live about 8 hours. Khan says a different actor had found his proof of concept.

Three ordinary failures, one new front door.

## Split the reader from the actor

1. **A reader** sees the untrusted text. No secrets, no write token, no shell, no shared cache, no network beyond the model. Its only output is structured, such as one label from a list.
2. **A check** that is ordinary code validates that output.
3. **An actor** with narrow rights applies it. It never sees the raw text.

```yaml title="triage.yml"
jobs:
  read:
    permissions: { contents: read }   # agent runs here, prints one label
  act:
    needs: read
    permissions: { issues: write }    # no agent; accepts only known labels
```

GitHub describes the same shape for its agentic workflows, generally available since October 2026: the agent gets no secrets and runs behind an egress firewall, it reads with read-only permissions, and writes are buffered and checked after it exits.

## The rest of the rules

- **Least agency:** only the tools the task needs. "Run any command" is rarely one of them.
- **Its own identity,** with short-lived credentials, so logs show what the agent did and you can switch it off alone.
- **Egress denied by default.**
- **A person approves** merge, publish, deploy and delete.
- **Its dependencies are dependencies.** Pin and review the extensions, tool servers, rules files and packages it loads or suggests.

An agent that writes code goes through the same review and checks as a person, with a size limit on changes, because nobody reviews 2,000 lines well.

Work through the choice in [the helpful agent](/incidents/the-helpful-agent).

```size
small: Run agents where you watch them, on your machine, without production credentials in the environment. No unattended agent on public input.
medium: Read-only agents in CI with structured output, egress rules and human approval for every write.
large: A paved agent runner with sandboxes, a tool allow list, per-agent identities and audit, so teams do not wire their own.
```

## Where it still bites

The output is also input. A summary written by a steered agent may carry instructions to the next agent, or a link that a person clicks. Treat what comes out as untrusted too.

The agent on a developer's laptop is often the least controlled of all: it sits next to cloud sessions, keys and source. Sandboxing and scoped tokens matter there as much as in CI.

## When to skip it

An agent that only reads your own repository on request and prints to your terminal needs little more than care with secrets. The controls grow with what it reads from strangers and what it can change.
