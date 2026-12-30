---
title: Five engineers need a written path, not a platform team
summary: Decide what shared tooling your head count can carry, from a README for five people to platform teams for a thousand.
level: design
minutes: 8
verified: 2026-12-31
terms: [platform engineering, team size, PaaS, platform team, internal developer platform]
models: [smallest-version, count-the-pagers]
check:
  - q: A company has five engineers and one product. Someone proposes hiring a platform engineer to build a developer portal. What do you do first?
    options: ["Hire, and let the portal prove itself over a year", "Write down how to run, ship and roll back, and fix the slowest step", "Install a hosted portal, which needs no hire"]
    answer: 1
    why: With five people there is nothing to discover and no queue to remove. The cost of a portal is real and the saving is close to nothing.
  - q: Which signal best justifies giving someone part of their week for shared tooling?
    options: ["The company passed twenty engineers last month", "A conference talk showed a portal", "Three teams each keep their own nearly identical pipeline", "The CTO wants to adopt Kubernetes"]
    answer: 2
    why: Repeated work that drifts apart is a cost you can point at. Head count alone is only a hint.
  - q: "Each of 100 developers saves 1.5 hours a week, for 46 weeks, at 90 dollars an hour, and half of that time becomes useful work. A four-person team costs 800,000 dollars a year. Does it pay back on time alone?"
    options: ["Yes, several times over", "Yes, but only just", "No, the value is about 310,000 dollars", "It cannot be estimated"]
    answer: 2
    why: 100 x 1.5 x 46 x 90 x 0.5 = 310,500. The same inputs with 400 developers give 1.24 million, which does pay.
sources:
  - title: "CNCF TAG App Delivery: Platforms white paper"
    url: https://tag-app-delivery.cncf.io/whitepapers/platforms/
    note: What a platform is, and that it should be optional, composable and self-service
  - title: "Team Topologies: Key concepts"
    url: https://teamtopologies.com/key-concepts
    note: The thinnest viable platform
  - title: "DORA: Platform engineering"
    url: https://dora.dev/capabilities/platform-engineering/
    note: Start with a minimum viable platform for the most common workflow
---
You already have a platform. It is whatever a developer must do to get a change in front of a customer: the laptop setup, the pipeline, the server, the one person who knows where the passwords are. The only choice is whether anyone designs it.

At five engineers, the designer is all of you, for a few days. A platform team at that size is a fifth of the company building things for the other four fifths.

```predict
q: 100 developers would each save 90 minutes a week with a good internal platform. Four people build and run it. On saved time alone, does it pay for itself?
options: ["Easily", "Not at this size", "Only if the tooling is free"]
answer: 1
why: With ordinary assumptions the saved time is worth about 310,000 dollars a year against about 800,000 for the team.
```

## The sum that decides

`value = developers x hours saved a week x weeks x hourly cost x share that becomes useful work`

Put in 100 developers, 1.5 hours, 46 weeks, 90 dollars and a half: 310,500 dollars a year. Four engineers at 200,000 each cost 800,000. At 400 developers the same inputs give 1.24 million, and the team pays for itself.

Every input is an assumption, so change them to yours. Outages avoided and audits passed are worth something too. The shape survives: the cost of a platform team is nearly fixed, and its value grows with the number of people using it. Small companies lose that trade.

## What five people need

- **One way to run it.** A new laptop runs the app in an hour, from the README.
- **One way to ship it.** A merge or one command deploys. A PaaS or a single server is fine.
- **One way back.** The rollback command is written down and somebody has tried it.
- **A name on each thing.** Service, database, domain, cloud account, pager.
- **A restore that has happened.** Managed database, backups on, [one restore timed](/learn/databases/backups-you-have-restored).

That is a platform. The [Team Topologies](https://teamtopologies.com/key-concepts) authors call the idea a thinnest viable platform: just enough to make product teams faster, which can be a page of agreed defaults.

A hosted platform as a service (PaaS) such as Heroku, Render, Fly.io or Vercel is a golden path you rent: deploys, logs, TLS and rollback come built in. Keep a Dockerfile or standard buildpack, configuration in environment variables and data you can export, so that leaving stays possible.

## What changes as you grow

The bands are judgement, not research. Use the trigger, not the number.

| Engineers | The platform is | Who owns it | Not yet |
| --- | --- | --- | --- |
| Up to 5 | A README, one pipeline, a PaaS or one server | Everyone, a name per thing | Kubernetes, portal |
| 5 to 20 | A template and a shared pipeline | A tenth or two of one person | Custom CLI, service mesh |
| 20 to 50 | Plus infrastructure modules and preview environments | One or two people, mostly | Own orchestrator |
| 50 to 200 | A golden path, self-service resources | A first platform team | Many clusters "for later" |
| 200 to 1,000 | Several capabilities, scorecards, a portal if finding things hurts | Teams with a product manager | A second rival platform |
| 1,000 to 5,000 | Its own organisation, control planes, research on developers | Directors and product managers | Rewriting it all at once |

Triggers worth acting on: the same infrastructure question every week, several near-identical pipelines, a new engineer needing more than a week to deploy, or a queue forming at one person.

```size
small: No platform team. Spend two days on the README, the one-command deploy and a restore test, then go back to the product.
medium: Name a part-time owner for the template and shared pipeline. Ask for time when teams are visibly doing the same work twice.
large: A funded team with a product-minded lead, a written list of what it does not do, and adoption it has to earn.
```

## Where it still bites

The person who "just knows" the infrastructure is a platform team of one with no backup and no roadmap. Write their knowledge down before you need it.

Regulation also ignores head count. Twelve engineers handling payments may need audit trails and separated access that a README cannot give. Buy it from your host where you can.

And starting late has a price. By the time forty services each deploy their own way, the common path is a [migration](/learn/platforms/migrations).

## When to ignore this lesson

If your product is developer infrastructure, or you run GPUs, strict data residency or hardware of your own from the first week, you may need dedicated people early. Size them to the problem, not to a diagram from a company with thousands of engineers.
