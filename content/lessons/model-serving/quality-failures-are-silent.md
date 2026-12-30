---
title: A model can be badly broken while every request returns 200
summary: Add quality signals that notice degradation your error rate and latency graphs cannot.
level: expert
minutes: 10
verified: 2026-12-31
terms: [quality SLI, canary prompt, sticky routing, degradation]
models: [make-it-visible, what-changed]
check:
  - q: Errors and latency are normal. Users say answers got worse this week. What is the first thing to establish?
    options: ["Whether users are imagining it", "What changed, and which slice of requests it affects", "A larger GPU order", "A new logo"]
    answer: 1
    why: Model, prompt, routing, engine, hardware or data. Slicing by version and server is how you tell them apart.
  - q: A bug affects 1% of servers, and routing keeps each conversation on one server. What do users experience?
    options: ["Every user sees about 1% bad answers", "A few users see mostly bad answers and the rest see none", "Nobody notices", "All requests slow down"]
    answer: 1
    why: Stickiness concentrates the damage, so reports look contradictory and the average looks fine.
  - q: Which check can run all day in production at low cost?
    options: ["A full human review of every answer", "Known prompts sent to every pool, with answers checked", "Retraining", "A penetration test"]
    answer: 1
    why: A small fixed set per server pool notices garbled or changed behaviour without reading any user's data.
sources:
  - title: "Anthropic: A postmortem of three recent issues"
    url: https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues
    note: Misrouting, output corruption and a compiler bug in 2025; why detection was slow
  - title: "Anthropic: An update on recent Claude Code quality reports"
    url: https://www.anthropic.com/engineering/april-23-postmortem
    note: Effort default, context clearing bug and prompt change in 2026
---
Your alerts watch for requests that fail. A wrong, garbled or forgetful answer is a successful request.

```predict
q: In August 2025, Anthropic had misrouted requests, stray characters from a server setting, and a compiler bug at once. What caught them?
options: ["Alerts on the error rate", "Mostly user reports, followed by investigation", "Automatic rollback of the release", "GPU temperature alarms"]
answer: 1
why: Their evaluations did not capture the degradation, partly because the model often recovers from isolated mistakes.
```

## What the published cases looked like

**Routing, 2025.** Some Sonnet 4 requests went to servers configured for a much longer context window. It began at 0.8% of requests; a load balancing change raised the worst hour to 16%. Routing was sticky, so affected users tended to stay affected.

**Corruption, 2025.** A server misconfiguration made rare tokens likely, so English answers gained characters from other scripts.

**Compiler, 2025.** A change to token selection exposed a latent bug in the compiler for one kind of hardware.

**Product settings, 2026.** A lower default reasoning effort, a bug that cleared earlier thinking on every turn when it should have done so once, and a prompt line limiting length. The API itself was not affected, and the context bug passed reviews, tests and internal use.

None of these would turn a status page red.

## Signals that see it

- **Synthetic prompts, continuously, per pool.** Fixed inputs with checkable answers, sent to every hardware type and region. Include one in each language you serve.
- **Cheap output checks on real traffic.** Unexpected scripts, broken JSON, repeated phrases, empty or cut-off answers, sudden change in length, refusal rate.
- **Sampled scoring.** A judge model or a person on a small sample, with consent and redaction.
- **User behaviour.** Regenerations, thumbs down, abandoned conversations, "that is wrong" follow-ups.

Record on every response the model, prompt version, engine version, server pool and hardware. Without those you cannot ask which slice is bad.

## Treat it as an incident

Declare it when quality evidence is good enough, not when it is proven. Roll back the newest change to anything in the chain first and investigate second. Pin affected users elsewhere if routing is sticky. Then turn the failing examples into permanent checks.

[Worse answers, no errors](/incidents/worse-answers-no-errors) lets you practise the decision.

```size
small: Read twenty real answers every Monday and keep a note of the model and prompt version in each log line.
medium: Ten synthetic prompts on a schedule, output checks with alerts, and a feedback button that records the versions.
large: Quality objectives per pool and use case, continuous evals in production, sliced dashboards and a rollback path for every layer.
```

## Where it bites

Privacy limits what you can look at. Anthropic said its own controls on access to user conversations slowed the investigation. That is a fair trade; plan for it with feedback users send deliberately.

Synthetic prompts test the paths they take. A bug that appears only in long sessions needs a long-session probe.

Users also adapt their wording and their mood, so a score moving a little is noise more often than news. Alert on large shifts and review small trends weekly.

## When to skip it

A batch job whose output a person checks needs no live quality alerting. A small internal tool can rely on colleagues complaining, as long as someone owns the complaint and can see which version produced the answer.
