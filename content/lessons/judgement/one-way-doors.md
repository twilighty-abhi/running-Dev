---
title: Spend your care on the doors that do not open again
summary: Sort decisions by what it costs to undo them, make the expensive ones smaller, and write them down.
level: design
minutes: 8
verified: 2026-12-31
terms: [reversibility, one-way door, two-way door, ADR, architecture decision record]
models: [one-way-door, chestertons-fence]
check:
  - q: Which of these deserves the most careful review?
    options: ["Changing the colour of a button", "Switching the logging library", "Publishing a public API that partners will build on", "Raising the number of app servers"]
    answer: 2
    why: Once others build on an API you cannot take it back without breaking them. The other three are undone by one more change.
  - q: You want to remove a column that you believe is unused. What makes this decision reversible?
    options: ["Drop it at night", "Stop reading and writing it first, wait, then drop it", "Ask two people to approve the drop", "Drop it on the replica first"]
    answer: 1
    why: Stopping use can be undone by a deploy. A drop can only be undone from a backup. Approval does not change what happens if you were wrong.
  - q: An accepted decision record turns out to be wrong a year later. What should you do with it?
    options: ["Edit it to say what you now think", "Delete it so nobody follows it", "Mark it superseded and write a new one", "Leave it and tell the team in chat"]
    answer: 2
    why: The old record explains why things were built as they were. Editing or deleting it removes the reasoning that the next person needs.
sources:
  - title: "Amazon: 2015 Letter to Shareholders"
    url: https://s2.q4cdn.com/299287126/files/doc_financials/annual/2015-Letter-to-Shareholders.PDF
    note: One-way and two-way doors, and the cost of treating every decision as the first kind
  - title: "Martin Fowler: Architecture Decision Record"
    url: https://martinfowler.com/bliki/ArchitectureDecisionRecord.html
    note: Keeping short records, their status and where to store them
  - title: "Michael Nygard: Documenting Architecture Decisions (2011)"
    url: https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
    note: The original short format
  - title: "Figma: How Figma's databases team lived to tell the scale"
    url: https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/
    note: Making a sharding change reversible by doing the logical step first
---
Teams will argue for a week about a web framework and then run a command that drops a column in four seconds. The first can be revisited. The second cannot.

Jeff Bezos put the split plainly in Amazon's 2015 shareholder letter: some decisions are one-way doors and need slow, careful work, while most are two-way doors and should be made quickly by individuals or small groups with good judgement. His complaint was that large organisations use the slow process for both.

```predict
q: A team must pick between two queue libraries. Both sit behind one small interface in their code. How long should the decision take?
options: ["A two-week evaluation with a written comparison", "An afternoon, then try one", "A vote by the whole department", "Wait until the load is known"]
answer: 1
why: If it is wrong, one module changes. Two weeks of comparing costs more than switching would.
```

## Ask what undoing it takes

| Undo costs | Examples | How to decide |
|---|---|---|
| A click or a deploy | A flag, instance size, an alert threshold | One person, now |
| Some days | A library, a CI system, a deployment tool | A short note and a trial |
| Months | The database engine, splitting a service, a cloud-specific core | Prototype, written record, second opinion |
| Cannot be undone | Deleting data, a published API, a leaked secret, an ID seen by others | Make it smaller first |

Reversibility is not fixed. You can often buy it. Hide a vendor behind your own interface. Stop writing a column before you drop it. Keep the old path running while the new one takes a few requests.

Figma did this with their database. Before physically splitting tables across machines, they made the application behave as if they were split while the data stayed on one host. Rolling that step back was a configuration change. Only when it had proved itself did they move data.

## Write the expensive ones down

An architecture decision record is a short file in the repository. Michael Nygard's version has a title, context, decision, status and consequences. One page is plenty.

```text
# 0007. Keep background jobs in Postgres
Status: accepted
Context: about 40,000 jobs a day, one worker host, two engineers.
Decision: a jobs table read with FOR UPDATE SKIP LOCKED.
Consequences: one less system to run. Job traffic loads the primary.
Revisit when: jobs pass 100 a second at peak, or another team needs the events.
```

The last line is our addition, and it earns its place. It turns "we decided" into "we decided for now", with a number that says when now ends. Number the files, and do not rewrite an accepted one. Supersede it.

```size
small: No process. For the handful of irreversible things, write five lines in the README.
medium: A folder of records for anything that would take more than a week to undo. Review them in the pull request, like code.
large: Records become how teams see each other's choices. Keep approval with the team that owns the system, and reserve wider review for decisions that bind other teams.
```

## Where it goes wrong

Doors that look two-way can jam. You can change your cloud provider in theory and not in this decade. Ask who has done the reverse move here, and try it once if you can.

Many small reversible choices can add up to an irreversible one. Each team picking its own language is easy to undo for a week and impossible after three years.

## When to ignore this lesson

During an incident, take the reversible action that reduces harm and discuss it later. A rollback does not need a record.

And if a choice is cheap to undo, skip the analysis entirely. A record for every library is a queue with extra steps.
