---
title: Your first platform is a README, a template and a shared pipeline
summary: Build the smallest thing that stops teams solving the same problem twice, and keep the logic where one change reaches everyone.
level: operate
minutes: 9
verified: 2026-12-31
applies: GitHub Actions reusable workflows
terms: [thinnest viable platform, TVP, service template, reusable workflow, shared pipeline, paved road]
models: [smallest-version]
check:
  - q: Ten repositories each contain their own copy of the build and deploy workflow. A security fix is needed. What would a shared reusable workflow have changed?
    options: ["Nothing, each repository still needs a commit", "One change in one place, picked up by callers of that version", "The fix would apply without any release", "Only new repositories would get it"]
    answer: 1
    why: Callers refer to the workflow instead of holding it. Moving a version tag, or bumping it by bot, carries the fix.
  - q: What should the first version of a platform be built around?
    options: ["Every workflow any team might need", "The most common workflow, made clearly better", "The portal, so people can discover it", "The hardest workload in the company"]
    answer: 1
    why: A narrow path that works earns feedback and trust. A broad one that half works earns neither.
  - q: Where should the deploy logic live?
    options: ["In the template, copied into each service", "In a wiki page people follow by hand", "In a shared, versioned place that services call", "On the platform engineer's laptop"]
    answer: 2
    why: Anything copied becomes many forks. Anything referenced can be fixed once.
sources:
  - title: "Team Topologies: Key concepts"
    url: https://teamtopologies.com/key-concepts
    note: Thinnest viable platform
  - title: "GitHub Docs: Reusing workflow configurations"
    url: https://docs.github.com/en/actions/concepts/workflows-and-actions/reusing-workflow-configurations
    note: Reusable workflows are called by other workflows instead of copied
  - title: "DORA: Platform engineering"
    url: https://dora.dev/capabilities/platform-engineering/
    note: Start with the most common workflow and avoid the big-bang release
---
Before anyone writes a controller or installs a portal, three artefacts will do most of the work: a page that says how things are done here, a repository to copy when starting a service, and a pipeline that services call instead of owning.

The order matters. The page finds the disagreements, the template settles them, and the pipeline keeps them settled.

```predict
q: You can give a new service either a 120-line pipeline file of its own, or a 10-line file that calls a shared one. A year later there are 30 services. Which needs less work when the deploy step changes?
options: ["The 120-line copies, because each team controls its own", "The 10-line callers, because the logic is in one place", "Both need 30 edits"]
answer: 1
why: Thirty copies means thirty reviews of a change nobody on those teams asked for. One shared file means one review.
```

## The page

`docs/how-we-ship.md`, no longer than you would read on your first day:

- What we use: language versions, database, host.
- How to create a service, run it, deploy it and roll it back.
- What we support, and what you are on your own with.
- Who to ask.

Write it, then follow it yourself on a clean machine. Every step you had to guess is a bug.

## The template

`service-template/` holds what every new service needs and nobody wants to invent: a health endpoint, [graceful shutdown and config validation](/learn/infrastructure/ready-for-production-from-day-one), structured logs, a Dockerfile, an owners file, a runbook stub, and the short pipeline below. Keep it small. Every file in it is a file that will [drift](/learn/platforms/template-drift).

## The shared pipeline

The logic lives once, in a repository of its own:

```yaml github-actions title="ci-shared/.github/workflows/service.yml"
name: service
on:
  workflow_call:
    inputs:
      service:
        required: true
        type: string
jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
      - run: make test
      - run: docker build -t "$SERVICE:$GITHUB_SHA" .
        env:
          SERVICE: ${{ inputs.service }}
```

Each service calls it:

```yaml github-actions title="orders/.github/workflows/ci.yml"
name: ci
on:
  push:
    branches: [main]
  pull_request:
jobs:
  service:
    uses: tiffin/ci-shared/.github/workflows/service.yml@v3
    with:
      service: orders
```

This example stops at the build. Your push and deploy steps go in the shared file too, behind the same input.

`@v3` is the choice that needs thought. A moving major tag delivers fixes to everyone at once, and delivers mistakes the same way. A commit hash is safe and goes stale unless a bot raises it. Many teams use the tag for their own workflows, protect it, and move it only after [a couple of services](/learn/safe-delivery/waves-and-bake-time) have run the new version.

Require the outcome, not this file. A team with a mobile app or a data job can keep its own pipeline, and then owns it.

## Then stop

Add the next piece when somebody asks twice. Usually it is a database module, then default dashboards and alerts, then preview environments. A list of services with owner, repository and tier is worth keeping from the start, because later tools are fed by it.

```size
small: The page alone, inside the repository's README. With one service there is nothing to share.
medium: All three, owned by a named person with a day or two a week. Refuse features with a single user.
large: The same three per main service type, now versioned with changelogs, plus modules for common resources. They remain the base under anything fancier.
```

## Where it still bites

A shared pipeline is a shared failure. One bad release stops every team from shipping, including the team trying to ship a fix. Keep a written way to deploy by hand, and test changes to the shared file in a canary service first.

Secrets and permissions are the other trap. A called workflow runs with credentials from the caller's side, so review it as you would production code. [Your pipeline is production](/learn/security/your-pipeline-is-production).

## When to ignore this lesson

A PaaS that builds from your repository and deploys on merge already is your shared pipeline. Add the page, skip the rest, and revisit when you outgrow the host.
