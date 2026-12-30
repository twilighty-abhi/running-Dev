---
title: A portal cannot fix a workflow that still ends in a ticket
summary: Decide whether you need a developer portal, what Backstage costs to run compared with the alternatives, and how to keep its catalog true.
level: design
minutes: 10
verified: 2026-12-31
applies: Backstage 1.58
terms: [developer portal, Backstage, software catalog, TechDocs, scorecard, catalog-info.yaml]
models: [smallest-version, count-the-pagers]
check:
  - q: Creating a database takes a ticket and three days. You add a portal form that opens that ticket. What changes for the developer?
    options: ["The wait disappears", "Almost nothing, the wait is the same", "The database becomes cheaper", "The ticket is approved automatically"]
    answer: 1
    why: The portal is one way in. What happens behind it decides how long it takes.
  - q: Backstage is best described as what?
    options: ["A finished hosted portal", "A framework you build a portal from", "A deployment tool", "A cloud provider"]
    answer: 1
    why: You assemble a frontend and backend from plugins and maintain that code, unless someone hosts it for you.
  - q: Which catalog entry is most likely to stay correct?
    options: ["One typed once at launch", "One that pager routing and deploys depend on", "One reviewed in an annual audit", "One owned by the platform team for everyone"]
    answer: 1
    why: Data that something depends on gets fixed the day it is wrong.
sources:
  - title: "Backstage: What is Backstage?"
    url: https://backstage.io/docs/overview/what-is-backstage/
    note: An open source framework with a catalog, templates, TechDocs and plugins
  - title: "Backstage: Descriptor format"
    url: https://backstage.io/docs/features/software-catalog/descriptor-format/
    note: The catalog-info.yaml fields
  - title: "Backstage Wrapped 2026"
    url: https://backstage.io/blog/2026/12/30/backstage-wrapped-2026/
    note: Twelve minor releases and the New Frontend System reaching 1.0
  - title: "Zalando Engineering: Sunrise, our developer platform based on Backstage"
    url: https://engineering.zalando.com/posts/2023/08/sunrise-zalandos-developer-platform-based-on-backstage.html
    note: Team size, integrations, catalog sync and shutting down old tools
  - title: "Atlassian: Compass"
    url: https://www.atlassian.com/software/compass
    note: Compass catalog and scorecards moving into DX
  - title: "Spotify Portal: Backstage as a service"
    url: https://portal.spotify.com/blog/backstage-as-a-service-spotify-portal
    note: A hosted Backstage offering
  - title: "CNCF: Backstage"
    url: https://www.cncf.io/projects/backstage/
    note: Incubating project
---
A developer portal is one screen over many things: what services exist, who owns them, their docs, and buttons that start workflows. It is the most visible part of a platform and the worst place to start, because a screen can be demonstrated long before anything behind it works.

```predict
q: Five engineers run your portal at 200,000 dollars each. You have 60 developers at 90 dollars an hour. How much must each developer save for it to break even?
options: ["About 15 minutes a week", "About 1 hour a week", "About 4 hours a week"]
answer: 2
why: "1,000,000 / 60 is about 16,700 dollars each, or 185 hours a year: 4 hours in each of 46 weeks. With 1,000 developers it is about 15 minutes."
```

## What Backstage asks of you

[Backstage](https://backstage.io/docs/overview/what-is-backstage/), started at Spotify and now a CNCF Incubating project, is a framework for building portals. It gives you a software catalog, software templates, TechDocs and plugins. You get a TypeScript application that you assemble, deploy, secure and upgrade. It shipped twelve minor releases in 2026.

Zalando is a useful published example of scale. In 2023 its Builder Portal team was an engineering manager and four engineers, with other teams owning further plugins. The portal synced over 40,000 catalog entities. Before it there had been more than 100 disconnected interfaces and resources. Its hardest technical problem was keeping the catalog in step with the systems that held the truth.

## The alternatives

| Option | What you carry |
| --- | --- |
| A README index and code owners | Almost nothing |
| Hosted Backstage, such as Spotify Portal | A subscription, less operating |
| A SaaS portal such as Port | A subscription, their data model |
| Self-run Backstage | A small team, permanently |

Check that a product is still sold before you plan around it. Atlassian, for example, says Compass catalog and scorecards are moving into DX.

## The catalog

```yaml title="catalog-info.yaml"
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: orders
  description: Takes and tracks lunch orders
spec:
  type: service
  lifecycle: production
  owner: team-checkout
```

Hand-typed data rots at the first reorganisation. In order of strength:

1. **Derive it** from repositories, deploys, cloud tags and the pager, instead of asking people.
2. **Depend on it.** No owner means no deploy and no page routing.
3. **Own by team**, synced from your identity provider, never by person.
4. **Report orphans** weekly to a named person.

## Scorecards

A scorecard checks each service against rules: has an owner, has an alert, runs a supported runtime. It helps when checks are automated, depend on the service's tier, link to a fix and go to the owning team first. A public league table of teams teaches them to satisfy the check and not the purpose.

## When it is the wrong first step

- You cannot yet create, deploy and get a database [without a ticket](/learn/platforms/self-service).
- People can still remember all the services.
- Nobody will own the portal after launch.
- You have no trustworthy source of ownership.

When you do build one, plan to switch off what it replaces. Zalando found that redirecting users and shutting old tools down mattered most, because habits and bookmarks keep them alive.

```size
small: No portal. A table in the README with service, owner and link does the job.
medium: A services file in one repository, checked in CI, plus good search in your Git host. Trial a hosted portal only if people cannot find things.
large: A portal over workflows that already work by API, with a funded team, derived ownership data and measured weekday use.
```

## Where it still bites

Plugins vary in quality and upkeep, and each one is code you now run with access to internal systems. Keep the list short.

A catalog that is 80 percent right is worse than it sounds. At night, nobody knows which 20 percent they are looking at.

## When to ignore this lesson

If many teams cannot answer "who owns this?" during incidents, a catalog alone can be worth building before self-service exists. Call it an ownership register, derive as much as you can, and do not call it a platform.
