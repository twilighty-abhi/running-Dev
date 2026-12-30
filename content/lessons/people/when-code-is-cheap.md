---
title: When code gets cheap, review and operations become the job
summary: Plan for more changes arriving at the same reviewers and the same production, using evidence about AI coding tools that is still thin.
level: expert
minutes: 10
verified: 2026-12-31
applies: Evidence published up to the end of 2026
terms: [AI coding agents, verification tax, review bottleneck, METR, amplifier]
models: [find-the-constraint, queues-explode, blast-radius]
check:
  - q: Pull requests per week double after agents arrive. Review capacity is unchanged and was 70% used. What happens?
    options: ["Lead time halves", "The review queue grows without limit, unless review gets shallower", "Nothing, since 70% leaves enough room", "Change fail rate must fall"]
    answer: 1
    why: Demand of 140% of capacity cannot be served. Either work waits longer each week or each review gets less attention.
  - q: What can you fairly take from METR's 2025 trial, where developers were 19% slower with AI?
    options: ["AI tools slow down all developers on all kinds of software work", "In that setting and with those tools, they were slower and felt faster", "Later research has proven that the tools now speed developers up", "What developers report about their own speed is a reliable measure"]
    answer: 1
    why: Sixteen people in their own mature repositories is a narrow setting. METR's 2026 follow-up leans toward a speed-up but cannot measure it well.
  - q: Which measure is best for judging whether agent use is helping delivery?
    options: ["The number of tokens each developer used during the month", "The number of lines of code merged into the main branch", "Review wait, rework and failure rate against the service history", "The number of pull requests each developer opened per week"]
    answer: 2
    why: The first, second and fourth count activity and are easy to inflate. The third shows whether finished, working change is arriving.
sources:
  - title: "DORA 2025 State of AI-assisted Software Development"
    url: https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf
    note: Survey findings on adoption, perceived productivity, throughput and instability
  - title: "DORA: Balancing AI tensions"
    url: https://dora.dev/insights/balancing-ai-tensions/
    note: Verification cost and reviewer load, from 1,110 open answers by Google engineers
  - title: "METR: Measuring the impact of early-2025 AI on experienced open-source developer productivity"
    url: https://arxiv.org/pdf/2507.09089
    note: The randomised trial, 16 developers and 246 tasks
  - title: "METR: We are changing our developer productivity experiment design (February 2026)"
    url: https://metr.org/blog/2026-02-24-uplift-update/
    note: Later estimates, their intervals and the selection problems
  - title: "DORA: Working in small batches"
    url: https://dora.dev/capabilities/working-in-small-batches/
    note: Small batches and the effect of AI adoption
---
An agent can open a pull request while you fetch coffee. Somebody still has to decide whether it is right, ship it, and be woken when it is not. If those capacities stay the same, the queue moves to them.

That is ordinary [constraint theory](/learn/people/flow), and you can act on it without knowing exactly how fast the tools make anyone.

```predict
q: In METR's 2025 trial, experienced developers took 19% longer with AI tools. What did they believe afterwards?
options: ["That AI had slowed them by about 20%", "That there was no difference", "That AI had made them about 20% faster"]
answer: 2
why: They forecast a 24% saving beforehand and estimated 20% afterwards, while the measurements showed the opposite sign. How fast it feels is weak evidence.
```

## What the studies can carry

| Study | What it did | What it found | Limit |
|---|---|---|---|
| METR, 2025 | Randomised 246 tasks by 16 developers in their own large repositories | 19% longer with AI | Small, unusual group, early 2025 tools |
| METR, 2026 | 57 developers, more than 800 tasks | Estimates lean faster, both intervals include zero | Heavy selection: people and tasks that needed AI stayed out |
| DORA, 2025 | Survey of nearly 5,000 | Over 80% perceive higher productivity; AI use goes with more throughput and more instability | Self-reported, associations |

METR says developers are probably sped up more by early 2026 than its 2025 figure showed, and that its own later data is only very weak evidence for how much. So quote neither "AI is 19% slower" nor any confident multiple.

DORA's reading is that AI amplifies what is already there. Its follow-up, from open answers by Google engineers, describes a verification tax: time saved writing is spent prompting and checking, and reviewing a large change is harder than producing it.

## The arithmetic of review

Suppose a team has 20 review hours a week and receives 28 changes needing 30 minutes each. That is 14 hours, 70% used. Agents raise it to 56 changes, 28 hours. That is 140%, so the queue grows by 8 hours of work every week. In practice it does not grow forever. Reviews get shallower, which is how the instability arrives.

## What to change

- **Cap change size.** Big diffs are now free to produce and expensive to check. DORA's 2025 work finds small batches go with better results from AI adoption.
- **One named human owns each change**, can explain it, and answers for it in production.
- **Machines check what machines can**: tests, types, policy, scans, before a person looks. Put automated review in front of the author first.
- **Spend human review by risk**, using the [same tiers](/learn/people/change-approval) as any change.
- **Limit work in progress**, counting agent runs. Ten unfinished branches are inventory whoever typed them.
- **Protect the way back.** Fast rollback and feature flags matter more when change volume rises.
- **Keep people able to debug.** Some work should still be done by hand, or nobody will understand the system at 3 a.m.

Agents that can act on infrastructure need their own identity and narrow permissions. See [agents in the pipeline](/learn/security/agents-in-the-pipeline) and [agents as platform users](/learn/platforms/agents-as-users).

```size
small: You are the only reviewer. Ask for small changes, read every line that ships, and keep rollback one command.
medium: A size limit, required checks, a named owner per change, and a weekly look at review wait and reverts.
large: Risk tiers enforced by the pipeline, review load visible per team, per-agent identity, and no leaderboards of tokens or pull requests.
```

## Where it still bites

This evidence will age faster than anything else in this course. Model and tool changes can move results within months. Recheck it, and trust your own review wait and rework rate over any published figure.

AI review of AI code can help, and it can share the author's blind spot. It is an extra check, not the accountable person.

## When to ignore this lesson

For a throwaway prototype or a script only you run, review is whatever you feel like. The moment other people depend on it, the constraint is back.
