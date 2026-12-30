---
title: Let the agent gather evidence, and keep the decision until it has earned it
summary: Use AI in incidents where it helps, test its claims on your own incidents, and limit what it can change.
level: expert
minutes: 9
verified: 2026-12-31
applies: Tools and studies as of December 2026
terms: [AIOps, SRE agent, root cause analysis, guardrails, autonomy levels]
models: [blast-radius, one-way-door]
check:
  - q: A vendor says its agent finds the root cause in 85% of incidents. What do you ask first?
    options: ["What it costs for each seat and each investigation it runs", "How a correct answer was defined, and on which incidents", "Which model it uses", "Whether it has a dark mode"]
    answer: 1
    why: Naming a suspicious service and explaining every cause are very different tests. Without the definition and the incident set the number means nothing to you.
  - q: An agent proposes restarting the primary database, "92% confident". What should happen?
    options: ["Approve, the confidence is high", "Ignore all its output, because agents cannot be trusted with anything", "Check the evidence, look for a reversible mitigation and see what a dry run would change", "Give it permission to act next time without asking"]
    answer: 2
    why: A self-reported confidence is not a measured accuracy. A primary restart is disruptive and hard to take back.
  - q: Why can log lines be a security problem for an agent that reads them?
    options: ["Logs are too long to fit into what the model can read at once", "An attacker can write text into logs that the model may treat as instructions", "Agents cannot parse JSON", "Logs are encrypted"]
    answer: 1
    why: User-controlled strings end up in logs. An agent with write access that obeys them is a remote control for whoever can send a request.
sources:
  - title: "ORCA-bench: Are Language Model Agents Ready for Oncall Root Cause Analysis?"
    url: https://arxiv.org/abs/2607.28545
    note: Benchmark of 1,079 tasks, best accuracy 25.3% on realistic inputs and 10.0% on hard
  - title: "Google SRE: AI engineering for reliable operations"
    url: https://sre.google/resources/practices-and-processes/ai-engineering-reliable-operations/
    note: Autonomy levels, guardrails, self-reported reductions in time to mitigate
  - title: "AWS: DevOps Agent is now generally available"
    url: https://aws.amazon.com/about-aws/whats-new/2026/03/aws-devops-agent-generally-available/
    note: An example of a shipping product, March 2026
---
Agents that read your metrics, logs, traces and code are on sale and working in real teams. Summarising a channel, drafting a timeline, writing a query and listing recent changes are useful today. Being trusted to diagnose and repair a new failure by itself is a different claim.

```predict
q: In a 2026 benchmark of realistic root cause tasks, the best of five frontier agents was fully accurate on about what share of medium difficulty tasks?
options: ["25%", "60%", "90%"]
answer: 0
why: ORCA-bench reports 25.3% on medium and 10.0% on hard. Other studies with other definitions of correct report much higher figures, which is the point.
```

## Read the number's definition

Published accuracy for incident diagnosis varies widely, because the systems, the faults and the meaning of "right" vary. So build your own test. Take 20 past incidents with a known answer, give the tool only what was available at the time, and score it. Count confident wrong answers separately. They cost the most, because a fluent story anchors a tired responder.

Google reports, about its own systems, that AI-suggested hypotheses cut time to mitigate by 10%, and curated investigation dashboards by about 44% on supported incidents. That is a company grading itself, and it uses the averaged measure that [MTTR](/learn/observability/why-mttr-misleads) warns about. Treat it as encouraging, not as your forecast.

## Autonomy, one scenario at a time

Google's paper describes levels from manual, through assisted and approval required, to acting alone on well defined cases, to full autonomy. A sensible ladder for you:

| Level | The tool may | Needs before promotion |
|---|---|---|
| Read | query and summarise | it is right often enough to save time |
| Propose | suggest an action with evidence | a record of good proposals on real incidents |
| Act with approval | run it after a human says yes | dry run, audit log, easy undo |
| Act alone | only listed, reversible actions | a long record for that exact action |

## Guardrails that do not depend on the model

- A separate identity with least privilege. Never a person's credentials.
- Read-only by default.
- A dry run for every change, with the affected scope shown.
- Rate limits and a stop switch.
- Limits enforced by the platform, such as "cannot remove more than one zone", that apply to humans too.
- Telemetry treated as untrusted input.

```size
small: Use an assistant to read logs and explain errors. Give it no credentials.
medium: A read-only agent wired to metrics, logs, deploys and code, posting a first summary in the incident channel.
large: Scored evaluation on your incidents, scenario by scenario promotion, an actuation service with its own checks, and cost per investigation on a dashboard.
```

## Where it still bites

Skills fade when the machine does the first look every time. Keep drills where people diagnose unaided. And an agent is only as good as the telemetry it reads. Missing trace context and unlabelled changes blind it as they blind you.

## When to ignore this lesson

If your incidents are rare and simple, an agent has little to add beyond what an assistant in your editor does. Spend the money on a rollback button. And this field moves quickly, so check the date on anything here, including this page.
