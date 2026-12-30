---
title: You build it, you run it fails when you hand over the pager and nothing else
summary: Decide who is paged for each service, and what developers need before being paged is fair and useful.
level: design
minutes: 9
verified: 2026-12-31
terms: [you build it you run it, on-call ownership, pager, ops team, SRE model, service ownership]
models: [count-the-pagers, blast-radius]
check:
  - q: Developers join on-call. They may not deploy, change alerts or see production logs. What happens?
    options: ["Quality rises quickly, because developers now hear about failures", "They can only pass it to operations, so two people are now woken", "The load on operations disappears within the first few weeks", "Alerts become accurate on their own as more people receive them"]
    answer: 1
    why: Responsibility without the means to act adds a person to the chain and teaches nothing.
  - q: Eight services, three teams of three people each, and only two services earn money at night. What is a sensible arrangement?
    options: ["Each of the three teams runs its own separate rota every night of the week", "One shared night rota for the two, with owners fixing the causes by day", "Drop night cover for every service, including the two that earn money", "The most senior engineer carries the pager for all eight services"]
    answer: 1
    why: Three people cannot sustain a rota. Pooling the few critical services spreads the nights while ownership of the causes stays with the builders.
  - q: What is the main benefit of paging the team that writes the code?
    options: ["It is cheaper than an operations team", "The people who can remove the cause feel the cost of it", "Developers diagnose everything faster", "It removes the need for runbooks"]
    answer: 1
    why: The point is the feedback loop. Speed of diagnosis and cost depend on many other things.
sources:
  - title: "Google SRE Book: Being On-Call"
    url: https://sre.google/sre-book/being-on-call/
    note: Rota size and load limits
  - title: "Google SRE Book: The Evolving SRE Engagement Model"
    url: https://sre.google/sre-book/evolving-sre-engagement-model/
    note: Developers carrying the pager first, and SRE taking it over with developers still in the rota
  - title: "Google SRE Book: Introduction"
    url: https://sre.google/sre-book/introduction/
    note: Returning operational work to developers
  - title: "Team Topologies: Key concepts"
    url: https://teamtopologies.com/key-concepts
    note: Stream-aligned teams as you-build-it-you-run-it teams, and cognitive load
---
Code that wakes its author gets fixed. That is the whole argument for "you build it, you run it", and it is a good one.

It assumes the author can act. A developer who is paged but cannot roll back, cannot silence a bad alert and has no time next week to fix the cause has not been given ownership. They have been given the night shift.

```predict
q: A company adds developers to the on-call rota and changes nothing else. Six months later, what is the most likely finding?
options: ["Far fewer pages", "Tired developers, and much the same pages", "The operations team is no longer needed"]
answer: 1
why: Pages fall when someone has the time and power to remove causes. A new name on the rota does neither.
```

## Five conditions

Check these before a team takes a pager. Each is a yes or no.

1. **Power to act.** The team can roll back, change a flag, edit its alerts and read its production data, without a ticket.
2. **A service that is really theirs.** Its failures are mostly theirs to fix, not those of a shared database that another team controls.
3. **Enough people.** Google's book suggests at least eight for a single site rota with primary and secondary. [On-call people can live with](/learn/observability/on-call-people-can-live-with) covers what to do with fewer.
4. **A platform underneath**, so the team is not also paged to run clusters and certificates.
5. **Time to fix.** Planned work includes removing last week's causes.

## Three arrangements

| Who is paged | Works when | Goes wrong when |
|---|---|---|
| The building team | The five conditions hold | Teams are tiny or own too much |
| A central operations or SRE team | Few, stable, well documented services | Developers never feel the cost of what they ship |
| Shared: central first, developers in the rota or on escalation | Critical services, mixed experience | Nobody is sure who owns the fix |

The models are less opposed than the slogans. In Google's own example of an SRE engagement, developers carried the pager first, SRE took it over after a readiness review, and two developers stayed in the rota. And when operational load passes the cap, it goes back to developers.

## Moving developers onto the pager

Do it in steps. Start with working hours only. Let each new person shadow, then take primary with a backup. Before the first night shift, delete or downgrade every page that needed no action in the last month. Say what they get: time back or pay, and authority to stop feature work when the load passes a written limit.

Then measure pages per shift and night pages, per team. If a team's numbers do not fall over two quarters, ownership exists on paper. Find which condition is missing.

```size
small: Everyone who ships is reachable. Page only for total failure, and fix the cause the next morning.
medium: One or two pooled rotas covering critical services. Owning teams get the follow-up work and the alert rules.
large: Teams page for their own services, with a platform team paged for the platform and SRE for a short list of critical paths, on written terms.
```

## Where it still bites

Not everyone can take nights. Caring duties, health and law differ between people and countries. A rota needs a way to opt out that does not end a career, and enough people to absorb it.

Some skills do not spread by rota. A developer on call for a storage system they touch twice a year will escalate, correctly. Keep the specialists and do not count that as failure.

## When to ignore this lesson

Software that customers run themselves has no pager of yours to hold, though someone must still answer support. And if the business can wait until morning, the right number of night rotas is none.
