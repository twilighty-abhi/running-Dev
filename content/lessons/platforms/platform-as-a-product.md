---
title: A platform has customers who can say no, so go and watch them
summary: Run a platform with user research, honest adoption numbers, a support rota and stated limits on what you own.
level: design
minutes: 9
verified: 2026-12-31
terms: [platform as a product, adoption, user research, shared responsibility, platform support, platform SLO]
models: [follow-one-request, find-the-constraint]
check:
  - q: Adoption of a new platform is low. Which first step tells you most?
    options: ["Mandate it and measure again", "Run more training sessions", "Watch non-adopting teams do the task their own way", "Add the most requested feature"]
    answer: 2
    why: Their way of working shows what yours is competing with. Training treats a refusal as ignorance.
  - q: A mandate takes adoption from 30 percent to 95 percent. What have you lost?
    options: ["Nothing that matters to you", "The signal that the product is good", "The ability to add new features", "A working on-call support rota"]
    answer: 1
    why: Required use says nothing about whether people would choose it.
  - q: The portal is down at 2 a.m. and deploys work from the command line. Who should be paged?
    options: ["Every platform engineer", "The product teams", "Nobody, it can wait for working hours", "The security team"]
    answer: 2
    why: Page by what stops production or an urgent fix. A screen over working tools does neither.
sources:
  - title: "DORA 2025 State of AI-assisted Software Development"
    url: https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf
    note: Treat the platform as a product with developers as customers, and the pitfalls of skipping research
  - title: "LeadDev: We built the platform. Nobody used it"
    url: https://leaddev.com/technical-direction/we-built-the-platform-nobody-used-it
    note: One author's account of observing teams, opening the roadmap and new success measures
  - title: "CNCF: Platform engineering maturity model"
    url: https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/
    note: Extrinsic push against intrinsic pull
  - title: "DORA 2024 Accelerate State of DevOps report"
    url: https://services.google.com/fh/files/misc/2024_final_dora_report.pdf
    note: Not collecting feedback on a platform had a negative effect
---
Your users did not choose to need you. Many can get round you with a script and a cloud account. That makes a platform a product in the plain sense: it has customers, competitors and a reputation.

```predict
q: A platform team's top three roadmap items are shown to product teams, who are asked to rank everything. Where do those three land?
options: ["Near the top, since the team knows the system", "They may not make the top ten", "Exactly where the team put them"]
answer: 1
why: One published account found exactly that. Builders see the system's gaps, users see their own delays.
```

## Research is mostly watching

Ask "show me your last deploy", not "would you use this?". Interviews give you the summary. Sitting in a team's sprint shows the workaround they forgot to mention.

In a LeadDev article, Sandeep Bharadwaj Mannapur describes an internal machine learning platform that three senior engineers, eight months into the build, were not using. The recovery began by embedding a platform engineer in product teams for six weeks to observe, then letting teams rank the roadmap. The platform's top three priorities were not in their top ten.

Watch the people who did not adopt. They hold the information.

## Adoption you can believe

The CNCF maturity model separates "extrinsic push", use because of mandates and incentives, from "intrinsic pull", use because it helps. Aim for pull, and keep mandates for outcomes such as security or the end of a system too costly to keep. When you mandate, fund the move and [do much of it yourself](/learn/platforms/migrations).

Measure a journey, not a log-in: the time for a team to get a new service into production without your help, the share of services on the path, and how many teams are still on it six months later.

Tell people what changed. A changelog, a demo and one team willing to say it helped do more than a poster.

## Support and ownership

- One front door for questions.
- A rotating support engineer, so the others can build.
- A repeated question is a documentation or product bug. Fix it.
- A short written list of what you do not do.

Publish who owns what:

| Thing | Platform team | Service team |
| --- | --- | --- |
| Cluster, runtime, ingress | Runs and pages | Reports faults |
| Pipeline and templates | Maintains | Chooses to use, owns changes |
| Service code, alerts, data | Gives defaults | Owns and pages |

Set [targets](/learn/observability/error-budgets) by what breaks. If the runtime stops, customers are hurt: page at night. If delivery stops, nobody can ship a fix: page for emergencies. If the portal stops, it waits until morning.

A platform that wakes product teams for its own faults loses them quickly. Route its failures to itself.

```size
small: No roadmap, no rota. Ask your four colleagues what annoyed them this week and fix one thing.
medium: A named owner who can say no, a visible short roadmap, and a monthly hour watching someone ship.
large: A product manager, research with a sample of teams, published targets, a support rota and a yearly list of what you will retire.
```

## Where it still bites

The loudest team is not the typical one. Weigh requests by how many teams have the problem.

A net promoter score from twenty people swings wildly with one bad week. Read the comments, and pair any score with a measured journey.

## When to ignore this lesson

Some things are not up for a vote. Audit logging, encryption and patching are requirements. Treat how people meet them as a product question, and whether they meet them as closed.
