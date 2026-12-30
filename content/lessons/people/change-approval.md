---
title: A board that meets weekly cannot see the risk, and makes each release carry more of it
summary: Replace external approval of ordinary changes with review, automation and risk tiers, and keep the evidence an auditor needs.
level: design
minutes: 9
verified: 2026-12-31
terms: [change advisory board, CAB, change approval, segregation of duties, risk tiers, peer review]
models: [blast-radius, one-way-door, what-changed]
check:
  - q: After an outage, a manager proposes that a weekly board approve every production change. What is the most likely effect on risk?
    options: ["It falls, because more people look", "Changes queue into larger releases, which are harder to check and undo", "Nothing changes", "It falls, but only for database changes"]
    answer: 1
    why: DORA found external approval associated with worse delivery and found no evidence of lower failure rates. Batching is the likely route.
  - q: An auditor requires segregation of duties. Which arrangement usually meets it with least delay?
    options: ["A director signs off each release by email before the team is allowed to deploy", "Required review by a second person, with the pipeline as the only way to production", "The author approves their own change and records a written reason for it", "A monthly meeting reviews every change after it has been released to users"]
    answer: 1
    why: No single person can push a change alone, and the record is produced automatically. Confirm the wording of your own obligation.
  - q: Which change should get extra scrutiny under a risk-tiered process?
    options: ["A copy fix on a settings page", "A dependency patch that passed all tests", "A migration that drops a column", "A new log line"]
    answer: 2
    why: It cannot be undone by redeploying. Reversibility and reach decide the tier.
sources:
  - title: "DORA: Streamlining change approval"
    url: https://dora.dev/capabilities/streamlining-change-approval/
    note: External approval and delivery performance, the alternatives, the new role for a CAB, and measures
  - title: "Google SRE Book: Introduction"
    url: https://sre.google/sre-book/introduction/
    note: Changes to live systems as a large source of outages, and staged, reversible rollout
---
A change advisory board (CAB) exists for a fair reason. Most outages start with a change: Google's SRE book puts it at roughly 70%. So it seems obvious that more people should look before anything ships.

The trouble is which people, and when. A board sees a ticket and a summary, days after the code was written, from too far away to spot the missing index.

```predict
q: What did DORA find about approval by an external board or manager and the change fail rate?
options: ["A much lower failure rate with it", "A slightly lower failure rate with it", "No evidence of a lower rate with it"]
answer: 2
why: External approval was associated with worse delivery performance, and the hoped for safety benefit did not show up.
```

## What the evidence says, and its reach

This comes from DORA's 2019 survey work. It is correlational, and it is about approval by people outside the team as a gate. It does not say review is useless. DORA recommends peer review during development, plus automation.

The likely mechanism is batching. If approval takes a week, people save changes up. Suppose a team ships 20 changes a week. One at a time, a failure has one suspect. In a weekly bundle it has 20, and rolling back removes all of them.

One finding is easy to miss: where an approval process existed, teams that understood it clearly did better. A vague process costs more than a strict one.

## Put the control where the knowledge is

- **A second person at review**, enforced by the repository. That is your segregation of duties: nobody changes production alone.
- **Automated checks** for the things humans miss when bored: tests, scans, [policy](/learn/infrastructure/policy-as-code).
- **Small, [staged](/learn/safe-delivery/waves-and-bake-time), reversible releases** with someone watching the error rate.
- **The pipeline as the only road to production**, so the record of who approved what writes itself.

## Tiers

| Tier | Example | Needs |
|---|---|---|
| Standard | Reversible, one service, tested path | Peer review and checks |
| Higher risk | Shared component, permissions, network | A second reviewer who knows that system, a rollout plan |
| Irreversible | Data deletion, format change, DNS cutover | A written plan, a rehearsed way back or an agreed lack of one, a named time |

Let code decide the tier where it can, from the paths touched. People argue less with a rule than with a judgement about them.

A CAB still has work: warning other teams of what is coming, and deciding real business trade-offs such as shipping risk against a deadline. It should not be reading diffs.

## Getting there without a fight

Offer the board data, not a doctrine. Count how many changes it saw last quarter, how many it rejected or altered, how long they waited, and which incidents followed approved changes. Then propose a trial: one low risk service uses peer review and automated evidence for two months, with its failure rate reported alongside. Decide in advance what result ends the trial.

```size
small: No board. Protect the main branch, require one reviewer if you have two people, and keep a deploy log.
medium: Peer review plus required checks for standard changes. A short written plan and a second reviewer for the risky ones.
large: Tiers applied by the pipeline, the board reduced to coordination and exceptions, and approval wait time reported like any other delay.
```

## Where it still bites

Some contracts and regulators name a board or an approver. Read the actual text with your compliance people. Often it asks for authorisation and evidence, which a pipeline gives, but you cannot assume that.

Peer review degrades too. A 2,000 line pull request approved in three minutes is a signature, not a control. Watch size and review time.

## When to ignore this lesson

For a change that moves money, affects physical safety or cannot be reversed for millions of records, a deliberate meeting of the right specialists is worth the wait. Make it the exception, and make the people in it the ones who understand the system.
