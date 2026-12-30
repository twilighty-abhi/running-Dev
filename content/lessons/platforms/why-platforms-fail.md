---
title: A platform can feel faster while delivery gets less stable
summary: Read DORA's platform findings with their limits, spot the common failure patterns, and agree in advance what would make you change course.
level: expert
minutes: 10
verified: 2026-12-31
terms: [J-curve, ticket-ops, ivory tower, change instability, platform failure]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: DORA's 2024 survey found platform users more productive, with throughput and change stability lower. What can you conclude?
    options: ["Platforms cause instability", "Platforms are safe to adopt without watching", "These things went together in a survey, so watch stability in your own delivery", "The productivity gain is false"]
    answer: 2
    why: It is correlation with several possible explanations, which the report itself lists as hypotheses.
  - q: Six months after launch, deploys are slower. Which check comes first?
    options: ["Whether the platform added steps and hand-offs to each change", "Whether developers attended training", "Whether to replace the CI product", "Whether the logo needs work"]
    answer: 0
    why: Added machinery between commit and production is the first explanation DORA offers for lower throughput.
  - q: When should you write down what would make you stop or reverse?
    options: ["When the first complaint arrives", "Before launch, with a baseline", "At the annual budget review", "Never, because dips are expected"]
    answer: 1
    why: Without a baseline and a limit, every dip can be called temporary for ever.
sources:
  - title: "DORA 2024 Accelerate State of DevOps report"
    url: https://services.google.com/fh/files/misc/2024_final_dora_report.pdf
    note: The platform engineering chapter, including figures and hypotheses
  - title: "DORA 2025 State of AI-assisted Software Development"
    url: https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf
    note: Adoption, dedicated teams, instability, AI and the common pitfalls
  - title: "DORA: Platform engineering"
    url: https://dora.dev/capabilities/platform-engineering/
    note: The J-curve and the antipatterns
---
Most platforms do not fail with an outage. They fail quietly: a team ships tooling, usage stays thin or becomes compulsory, and a year later nobody can say what changed.

```predict
q: In DORA's 2024 survey, users of an internal developer platform reported higher productivity. What did change stability do, compared with people without one?
options: ["It rose by about as much", "It was unchanged", "It fell by about 14 percent"]
answer: 2
why: Individual productivity was 8 percent higher and team performance 10 percent higher, while throughput was 8 percent lower and change stability 14 percent lower.
```

## What DORA found

The 2024 survey, with nearly 3,000 respondents, defined platforms broadly: 89 percent said they used one. Against people without one, users reported:

| Measure | Difference |
| --- | --- |
| Individual productivity | 8% higher |
| Team performance | 10% higher |
| Organisation's delivery and operations performance | 6% higher |
| Throughput | 8% lower |
| Change stability | 14% lower |

Developer independence, doing the whole job without relying on an enabling team, went with about 5 percent higher productivity. Being required to use the platform exclusively for the whole lifecycle went with 6 percent lower throughput. A dedicated platform team went with a 6 percent gain at team level and little for individuals.

The report offers explanations, not proof: more hand-offs between systems, more experimentation and so more rework, a platform that passes bad changes through, or troubled organisations being the ones that start platforms.

In 2025, with nearly 5,000 respondents, 90 percent had at least one platform and 76 percent at least one dedicated team. Good platforms still came with a small but credible rise in instability. Where platform quality was high, AI adoption's effect on organisational performance was strong and positive. Where it was low, the effect was negligible.

## The patterns

| Pattern | What you see | Way out |
| --- | --- | --- |
| Build it and they will come | Low use, "they need training" | [Watch users](/learn/platforms/platform-as-a-product) |
| Ticket-ops | New front, same wait | [Self-service](/learn/platforms/self-service) the top request |
| Ivory tower | Mandates, shadow scripts | Require outcomes, offer the path |
| Big bang | A year without users | One journey, one team, this month |
| One size fits all | Data and mobile teams outside | [Exits](/learn/platforms/golden-paths) with stated terms |

## The dip, and when to stop calling it one

DORA describes a J-curve: early gains, then a dip as complexity grows, then recovery as the platform matures. It happens in many changes of this kind. It is also the most convenient excuse available.

So before launch, record the baseline: lead time, change fail rate, time to a new service and one satisfaction question. Write a limit, such as "if change fail rate is still above baseline after two quarters, we remove the newest steps and find out why".

Watch instability on purpose. Faster feedback, better tests in the path and [staged rollout](/learn/safe-delivery/canary-size) are the platform's job, not only the team's.

```size
small: Your failure mode is building a platform at all. Keep the README honest instead.
medium: Watch for one person becoming the queue, and for a template nobody updates.
large: Baseline every journey you change, publish the results including the bad ones, and give leadership a before and after in their terms.
```

## Where it still bites

Survey averages do not tell you about your company. They tell you what to check.

Losing a sponsor kills platforms that were working. If the only evidence of value is the team's own account, the next budget review is a risk.

## When to ignore this lesson

A small, voluntary tool that three teams like does not need a baseline programme. Keep it, and revisit these questions when it becomes compulsory or gets a budget.
