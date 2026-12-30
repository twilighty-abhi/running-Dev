---
title: A golden path is a promise of support, and most of it is after day one
summary: Design one opinionated route for your most common service, covering the years after creation and the teams that need to leave it.
level: design
minutes: 10
verified: 2026-12-31
terms: [golden path, paved road, escape hatch, day two, supported stack]
models: [follow-one-request, smallest-version]
check:
  - q: A template creates a repository and a first deploy in ten minutes. Rotating a secret or changing the database schema is undocumented. What is missing?
    options: ["A nicer creation form", "The day two part of the path", "A mandate to use the template", "A second template"]
    answer: 1
    why: A service is created once and operated for years. A path that stops at creation leaves teams to invent the hard parts.
  - q: A team needs a graph database that the path does not offer. What is the best answer?
    options: ["Refuse, so that the path stays clean", "Add it to the path at once", "Let them run it, and say plainly what support they lose", "Ask them to use the relational database anyway"]
    answer: 2
    why: An exit with stated terms keeps the path honest. Forcing a poor fit produces quiet workarounds.
  - q: Which rule should be mandatory for every service, on or off the path?
    options: ["It must use the template", "It must have a named owner and patched base images", "It must be written in the main language", "It must deploy through the portal"]
    answer: 1
    why: Require outcomes. The path then wins because it meets them for free.
sources:
  - title: "Spotify Engineering: How we use golden paths to solve fragmentation"
    url: https://engineering.atspotify.com/2020/8/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem
    note: The opinionated and supported definition, tutorials per discipline, and Golden State checks
  - title: "CNCF TAG App Delivery: Platforms white paper"
    url: https://tag-app-delivery.cncf.io/whitepapers/platforms/
    note: Platforms should let teams provide their own capabilities when necessary
  - title: "DORA 2024 Accelerate State of DevOps report"
    url: https://services.google.com/fh/files/misc/2024_final_dora_report.pdf
    note: Break-out methods support independence, and exclusive use was tied to lower throughput
---
Spotify defines its golden path as the "opinionated and supported" path to build something. Both words matter. Opinionated means someone chose. Supported means that when it breaks, it is somebody's job.

A template on its own is neither. It is a head start that nobody answers for.

```predict
q: A team creates a service from your template on Monday. Over the next three years, roughly where does its effort go?
options: ["Mostly into creating it", "Mostly into changing and operating it", "Evenly between the two"]
answer: 1
why: Creation takes hours. Deploys, upgrades, incidents and schema changes take the rest of the service's life.
```

## Design it from a real journey

1. Count what teams build. Pick the most common kind, often an HTTP service with a database.
2. Watch two teams take one to production today. Time each step, including the waiting.
3. Write the steps down and follow them on a clean machine.
4. Automate the slowest and most error-prone steps first.
5. Ship it to one willing team, sit beside them, and fix what they trip on.

Spotify writes a step-by-step tutorial per engineering discipline, aimed at new joiners, who are encouraged to do it in their first two weeks. That gives the path a steady supply of fresh testers. When readers complained that the tutorials were too long, the answer was that the path itself was long, and that was the thing to shorten.

## Day two is the product

| Moment | The path answers |
| --- | --- |
| Ship | How a change reaches production, and how it comes back |
| Watch | Where logs, metrics and the first alert are |
| Change | How to add config, a secret, a schema migration |
| Grow | How to scale, and what it costs |
| Keep current | Who raises the base image and runtime, and how |
| Break | The runbook, and who the platform team pages |
| End | How to delete it, data included |

Go through the table for your own path and write "you work it out" wherever that is true. Those rows are your roadmap.

## Escape hatches

Every abstraction meets a case it did not expect. Decide the exits before the first one arrives:

- **Pass-through.** A field that sends raw settings to the layer underneath.
- **Eject.** Generate the underlying files, hand them to the team, stop managing them.
- **Bring your own.** The team runs a different component that still meets the mandatory checks.

For each, write what the team now owns. DORA's 2024 report recommends giving users ways to break out, and accepts that this adds complexity.

Watch how often the hatches are used. If half your services pass through raw settings, the path is wrong, not the teams.

## Mandate outcomes, offer the path

Make a short list compulsory: a named owner, patched images, audit logs, secrets out of Git, backups for data. Enforce it with [policy checks](/learn/infrastructure/policy-as-code) on every service. Then make the path the cheapest way to pass.

Spotify explored "Golden State" checks, a list that tells engineers whether a system follows the path. Such checks work when a failure comes with a fix, and turn into theatre when they only produce a colour.

The [golden path lab](/labs/golden-path) lets you trade scope, mandates and update methods over two years. Its numbers are invented to show the shape of the trade-offs, not to predict yours.

```size
small: The path is the README. "Supported" means whoever wrote it answers questions.
medium: One path for the main service type, with every row of the day two table filled, even if several say "by hand, like this".
large: A path per major discipline, each with a named owner, a version, a changelog and automated checks. Retire paths as deliberately as you add them.
```

## Where it still bites

A path ages. The tool inside it gets replaced and the tutorial still shows the old one. Test the path from empty on a schedule, the way you [test a restore](/learn/databases/backups-you-have-restored).

Paths also hide things. A developer who has only pressed the button cannot debug what is behind it at night. Teach the mechanics once, then automate them.

## When to ignore this lesson

If every team builds something different, such as firmware, a data pipeline and a mobile app with one team each, there is no common journey to pave. Share the outcomes and the guardrails, and leave the routes alone.
