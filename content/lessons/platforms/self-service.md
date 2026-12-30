---
title: Self-service ends when the developer can also resize, restore and delete
summary: Offer a resource with no ticket, using guardrails that run every time and a lifecycle that lasts past creation.
level: design
minutes: 10
verified: 2026-12-31
terms: [self-service, guardrail, gate, ticket queue, preview environment, provisioning]
models: [find-the-constraint, one-way-door]
check:
  - q: Developers can create a database from a form, but resizing or restoring one means opening a ticket. What have you built?
    options: ["Complete self-service", "Self-service creation only", "A platform as a service", "A working set of guardrails"]
    answer: 1
    why: The request that arrives during an incident is restore or resize. Those still wait in a queue.
  - q: Which check is a guardrail and not a gate?
    options: ["A weekly board approves each new database", "A rule refuses any production database without backups, automatically", "A senior engineer reviews every plan by hand", "A manager signs a form"]
    answer: 1
    why: A guardrail runs every time without a person. A gate waits for one.
  - q: Which action is most reasonable to keep behind a human approval?
    options: ["Creating a small staging database", "Restarting a service", "Deleting a production database and its backups", "Creating a preview environment"]
    answer: 2
    why: It is rare, expensive and cannot be undone. That is what a person's attention is for.
sources:
  - title: "DORA: Platform engineering"
    url: https://dora.dev/capabilities/platform-engineering/
    note: The ticket-ops trap and self-service golden paths
  - title: "DORA 2024 Accelerate State of DevOps report"
    url: https://services.google.com/fh/files/misc/2024_final_dora_report.pdf
    note: Developer independence and its link to productivity
  - title: "CNCF TAG App Delivery: Platforms white paper"
    url: https://tag-app-delivery.cncf.io/whitepapers/platforms/
    note: Users should be able to request and receive capabilities themselves
---
Ask one question of anything called self-service: can a developer get the outcome at 3 a.m. with nobody from your team awake? If not, you have a ticket queue with a nicer front.

The queue is usually the cost. Creating a database takes minutes of machine time and days of waiting for a person.

```predict
q: A database request takes 20 minutes of work and waits 3 days in a queue. You make the work twice as fast. How much sooner does the developer get it?
options: ["Twice as soon", "About 10 minutes sooner in 3 days", "A day sooner"]
answer: 1
why: The wait is in the queue. Removing the hand-off is the only change that matters.
```

## The request

State what is wanted, not how to build it:

```yaml title="requests/orders-db.yaml"
kind: Database
name: orders
team: team-checkout
environment: prod
engine: postgres
size: small
tier: critical
```

A pipeline or a [control plane](/learn/infrastructure/control-planes) then does the same steps every time:

1. Check the request against policy: allowed sizes, region, budget, owner present.
2. Create the resource from a [module](/learn/infrastructure/modules-worth-having) that carries your defaults.
3. Put the credentials in the secret store. Never in chat or a ticket.
4. Attach monitoring, alerts and the backup schedule.
5. Report status back, with a readable reason when it fails.
6. Record the owner and the cost.

For a form to feel instant and a pull request to feel reviewable, both should write the same request. Start with the pull request. It gives you history and review for free.

## Guardrails, not gates

A gate is a person who approves. A guardrail is a rule that runs on every request. Prefer them in this order: safe defaults, inputs that cannot express the bad thing, [policy checks](/learn/infrastructure/policy-as-code) in CI and at admission, cloud organisation limits, then detection after the fact.

A good refusal teaches:

```text
Refused: production database "orders" asks for backup: none.
Tier "critical" needs daily backups and point-in-time recovery.
Remove the line to get the default. Help: #platform
```

Keep a human for the few actions that are irreversible or very expensive.

## The rest of its life

| A year later | Self-service needs |
| --- | --- |
| It is slow | Change `size`, see the cost and the downtime before agreeing |
| A bad migration ran | [Restore to a time](/learn/databases/backups-you-have-restored), into a new instance |
| The version is ending | An [upgrade](/learn/databases/major-upgrades) you can rehearse on a copy |
| The team reorganised | Ownership that moves in one place |
| The feature was cut | Delete, with a final snapshot and a confirmation |

Most platforms stop at creation, and trust is won or lost in this table.

## Environments are a resource too

A preview environment per pull request is self-service that removes the queue for "the staging server". The cost is `open pull requests x hourly cost x hours alive`, so give each one an expiry. Data is the hard part. Seed scripts are cheap and unrealistic, snapshot restores are realistic and slow. Do not copy raw production personal data into either.

```size
small: Click the database into being in your provider's console, turn backups and deletion protection on, and write down who owns it. A request system here costs more than it saves.
medium: A short request file and a pull request that applies a module. One named reviewer only for production, until the policy checks catch what the reviewer would.
large: An API with status, policy and quotas, used by the portal, the command line and automation alike. Publish how long requests take and how many needed a human.
```

## Where it still bites

Self-service makes creating easy and leaves deleting hard, so resources pile up. Require an owner and, outside production, an expiry, and [sweep for waste](/learn/cost/the-waste-sweep).

Count the requests that ended in a chat message to your team. A falling ticket count can mean the questions moved somewhere you do not measure.

## When to ignore this lesson

If someone asks for a new database twice a year, a two-line ticket is the right tool. Automate the request that people wait for every week.
