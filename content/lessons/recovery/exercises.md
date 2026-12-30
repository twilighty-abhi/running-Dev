---
title: A recovery plan you have not run is a guess with headings
summary: Run tabletops, restores and failovers on a schedule, and score each one against the targets.
level: design
minutes: 9
verified: 2026-12-31
terms: [tabletop exercise, drill, dr test, full-scale exercise, scorecard]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: A nightly job restores the database and checks row counts. Has disaster recovery been tested?
    options: ["Yes, since the data restores", "Only one backup has, not the order, access or people", "Yes, if it runs every night", "No, because restores are not useful"]
    answer: 1
    why: A restore test proves one copy. Recovery also needs access, sequence, capacity and someone who knows the steps.
  - q: Which result is the most useful from an exercise?
    options: ["The test passed on its first attempt", "The team came away feeling confident", "Restore took 190 minutes against 120", "Nothing unexpected happened on the day"]
    answer: 2
    why: A measured gap can be fixed. "Passed" hides how close you came and what you skipped.
  - q: What should a tabletop scenario include to find more than the plan already says?
    options: ["The most common small fault", "The only backup admin being away", "A script that holds every answer", "A promise that all tools work"]
    answer: 1
    why: Plans assume people and tools are present. Removing one shows what depends on it.
sources:
  - title: "NIST SP 800-34 Rev. 1: Contingency Planning Guide"
    url: https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf
    note: Tabletop and functional exercises, matched to system impact
  - title: "Google Cloud: SRE principles in practice for business continuity"
    url: https://cloud.google.com/blog/products/management-tools/sre-principles-in-practice-for-business-continuity
    note: DiRT, real and simulated incidents, using capacity not needed at the time
  - title: "The Asia Business Daily: Audit findings on the Daejeon data centre fire"
    url: https://view.asiae.co.kr/en/article/2026090710145353550
    note: Press report that 501 systems had no restore drill since 2015
---
Every plan reads well. The gaps are in the things nobody thought to write: the password that only one person has, the script that assumes the old hostname, the step that says "restore the database" and stops there.

Only running it finds those. Start small enough that you will do it this month.

```predict
q: After the 2025 Daejeon data centre fire, how many of the government systems there does the audit, as reported in the press, say had run no restore drill since 2015?
options: ["About 5", "About 50", "About 500"]
answer: 2
why: The report gives 501 systems, which it puts at 72.6% of all its information systems. Untested was the normal state, and it was found out by a fire.
```

## Four rungs

| Exercise | What happens | What it finds | A starting frequency |
| --- | --- | --- | --- |
| Tabletop | Talk through a scenario | Who decides, who is told, missing steps | Quarterly |
| Component restore | Restore one store into an isolated place | Broken backups, real duration | Weekly, automated |
| Partial failover | Move one service or zone | Hidden dependencies, quotas | Quarterly |
| Full failover or rebuild | Tier 1 moves or is rebuilt | Order, capacity, the way back | Yearly |

The frequencies are a suggestion. Some regulators set their own, see [the plan](/learn/recovery/a-plan-on-one-page). NIST's guide scales the exercise to the system: a tabletop for low impact, a functional exercise for moderate, a full-scale one with failover for high.

## Design one that teaches

1. **State a claim to test.** "We can serve orders within 2 hours, losing under 5 minutes."
2. **Add a complication.** The backup administrator is on a flight. Single sign-on is down. The newest backup is bad.
3. **Forbid what would not exist.** If the wiki is down in the story, nobody opens it.
4. **Set abort conditions** and name who can stop it.
5. **Give one person the clock and notes,** and nothing else to do.
6. **Debrief without blame,** file actions with owners and dates, and run it again.

## Score it in numbers

```ini
exercise        = region loss, orders service, 2026-11-14
detect_minutes  = 4       # alert to a person
decide_minutes  = 22      # person to "go"
restore_minutes = 96      # "go" to system up
verify_minutes  = 41      # system up to business working
data_lost       = 70s
target_total    = 120     # minutes
steps_failed    = 2
steps_from_memory = 5
single_person_steps = 3
```

These numbers are made up, to show the shape. Total is 163 minutes against 120. The restore is the largest slice, but decision and checking together are 63 minutes, which no faster disk will fix.

## What large operators do

Google runs a programme it calls DiRT, disaster recovery testing, with real and invented incidents that test systems, processes and people. It does take parts of production down, using capacity not needed at that moment to avoid hurting users. Borrow the idea, not the scale: only break what you can put back.

```size
small: Twice a year, restore to a fresh machine while a colleague follows your notes and you say nothing.
medium: Automated restores, a quarterly tabletop, and one failover or rebuild a year with a scorecard.
large: A scheduled programme across teams, unannounced tests once announced ones pass, suppliers included, results reported to leadership.
```

## Where it still bites

Exercises drift toward what will pass. Rotate who writes the scenario and who runs the steps. An announced test with the best engineers in the room says little about a holiday weekend. And a finding with no owner returns next year.

## When to skip the grand version

Do not schedule a full failover before a single restore works. The lower rungs are cheaper and find most of the early faults. Climb when they stop finding things.
