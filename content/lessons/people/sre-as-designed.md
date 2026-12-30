---
title: SRE without the authority to hand work back is an operations team with a new name
summary: Decide what to take from Google's SRE design (toil limits, budgets, engagement rules) and what only makes sense at its size.
level: design
minutes: 9
verified: 2026-12-31
terms: [SRE, toil, 50 percent cap, production readiness review, engagement model, site reliability engineering]
models: [count-the-pagers, numbers-before-opinions]
check:
  - q: A six person SRE team runs weekly primary and secondary on call. What is the lowest share of each person's time that goes to on-call weeks?
    options: ["About 10%", "About 17%", "About 33%", "About 50%"]
    answer: 2
    why: Each person spends one week as primary and one as secondary in every six, so 2 / 6. It is a floor, before tickets and manual work.
  - q: Which of these is toil in Google's sense?
    options: ["A weekly planning meeting", "Restarting a stuck worker by hand every few days", "Designing a new sharding scheme", "Debugging a fault nobody has seen before"]
    answer: 1
    why: It is manual, repeated, automatable and leaves the service no better. Meetings are overhead, and novel work is engineering.
  - q: A service team asks SRE to take over a service that pages ten times a night. What does the SRE design suggest?
    options: ["Accept it, because SRE exists for operations", "Hire more SREs first", "Keep it with the developers until the load is brought down, with SRE advising", "Silence the noisy alerts and accept it"]
    answer: 2
    why: Taking it as is removes the developers' reason to fix it. Support is something a service qualifies for.
sources:
  - title: "Google SRE Book: Introduction"
    url: https://sre.google/sre-book/introduction/
    note: The 50% cap on operational work and redirecting overflow to developers
  - title: "Google SRE Book: Eliminating Toil"
    url: https://sre.google/sre-book/eliminating-toil/
    note: Definition of toil, the on-call floor and Google's survey average
  - title: "Google SRE Book: The Evolving SRE Engagement Model"
    url: https://sre.google/sre-book/evolving-sre-engagement-model/
    note: Production readiness reviews, not all services getting SRE, and frameworks
  - title: "Google SRE Workbook: How SRE relates to DevOps"
    url: https://sre.google/workbook/how-sre-relates/
    note: SRE as one implementation of DevOps
---
Many companies have renamed an operations team "SRE" and left everything else alone. Google's design depends on rules about what that team may refuse. Without them you have the old queue with a better title and higher salaries.

Google's own phrase is `class SRE implements interface DevOps`: DevOps names the aims, and SRE is one fairly opinionated way to meet them.

```predict
q: Google's SRE book caps operational work (tickets, on-call, manual tasks) for its SREs. What happens to the excess?
options: ["SREs work overtime", "It goes back to the product developers", "It is dropped"]
answer: 1
why: Bugs and tickets are reassigned and developers rejoin the pager rotation until the load is back to 50% or less. The cap protects engineering time and gives developers a reason to fix causes.
```

## Toil is a number

Toil is work on a running service that tends to be manual, repeated, automatable, reactive, without lasting value, and growing with the service. Meetings and paperwork are overhead, not toil.

On-call sets a floor. With weekly primary and secondary shifts, six people spend at least 2 weeks in 6 on call, 33% of their time. Eight people spend 2 in 8, 25%. Google reports that its surveys averaged about 33% toil, with individuals from 0% to 80%. Read that range before you read the average.

You can measure this without a tool. For two weeks, have the team tag each piece of work as toil, overhead or engineering, in half day units. Then take the largest toil source and remove its cause.

## Support is earned

Not every Google service gets an SRE team. Where one does, a **production readiness review** comes first: the SREs examine the design, monitoring, emergency handling and capacity, and the gaps are fixed before they accept the pager. Developers stay available afterwards. Other models are consultation, early involvement in design, and shared frameworks that give a service sound production defaults from its first day.

That last one is the part most companies can copy. Ten services built from one good template need less rescue than ten special cases. See [golden paths](/learn/platforms/golden-paths).

## What to take, at your size

| Piece | Cost to adopt | Take it when |
|---|---|---|
| [SLOs and an error budget](/learn/observability/error-budgets) | An agreement with product | You argue about speed against stability |
| A toil limit | Two weeks of tagging, then discipline | One person or team drowns in tickets |
| A readiness checklist | A page | Services go live with no alerts or owner |
| Handing work back | Management backing | There is a central team to protect |
| A dedicated SRE team | Several hires and a rota | A few services are critical enough to justify it |

Embedding one reliability engineer in a product team, or making reliability a rotating duty, are reasonable variations. Judge them by whether the toil gets removed, not by what the role is called.

```size
small: No SRE. Write down your toil, remove the worst item each month, and set one outage limit that stops feature work.
medium: One or two people who build shared tooling and coach teams. Product teams keep their pagers. Use a one page readiness checklist.
large: SRE teams for the services that justify them, with written entry rules, a toil limit that is measured, and a way to give a service back.
```

## Where it still bites

Returning work only works if leadership backs it on a bad week. An SRE manager who sends a pager back and is overruled has learned that the cap is advice.

The 50% figure is Google's choice, not a law. A young team may be far above it while it builds the automation that will bring it down. Watch the direction.

Central experts can become the only people who understand production, which recreates the wall. Rotate developers through reliability work.

## When to ignore this lesson

If your whole engineering group fits round one table, a separate reliability function adds a handover and nothing else. Borrow the habits (count toil, set a target, review incidents) and skip the organisation chart.
