---
title: Your system is already partly broken, and people are holding it up
summary: Look for the combinations and the daily repairs behind reliability, and spend effort on the ability to adapt as well as on preventing repeats.
level: expert
minutes: 9
verified: 2026-12-31
terms: [How Complex Systems Fail, Safety-II, resilience engineering, latent failure, work as done, root cause]
models: [blast-radius, trigger-or-loop, chestertons-fence]
check:
  - q: After an outage the team adds a second confirmation prompt to the command involved. What is the risk Richard Cook's essay points to?
    options: ["The prompt slows the command so much that people stop using the tool at all", "It adds complexity at the last step and leaves the hidden faults where they are", "There is no risk, because an extra check can only make the system safer", "The same chain of events is now certain to repeat within a few months"]
    answer: 1
    why: An identical chain of events is already unlikely. A patch on the final action adds coupling and teaches people to click through.
  - q: A cron job fails about twice a week and someone restarts it by hand. It is not on any dashboard. What is it?
    options: ["Background noise that can be ignored while users are unaffected", "Work that keeps the system running and that planners cannot see", "Proof that the team which owns the job has been careless", "A sign that monitoring works, since someone noticed the failure"]
    answer: 1
    why: The manual restart is part of how the system works. If that person is away, you discover a failure you have had all along.
  - q: Which question is a Safety-II question?
    options: ["Who caused last week's outage?", "What did people do to keep last Tuesday's risky migration working?", "Which control was missing?", "How do we make sure this never happens again?"]
    answer: 1
    why: Safety-II studies how things usually go right under varying conditions. The other three start from the failure.
sources:
  - title: "Richard Cook: How Complex Systems Fail"
    url: https://how.complexsystems.fail/
    note: Degraded mode, multiple contributors, hindsight, change and new failure, people creating safety
  - title: "Hollnagel, Wears and Braithwaite: From Safety-I to Safety-II (white paper)"
    url: https://www.england.nhs.uk/signuptosafety/wp-content/uploads/sites/16/2015/10/safety-1-safety-2-whte-papr.pdf
    note: The two views of safety, and work as imagined against work as done
---
Richard Cook was a doctor who studied how accidents happen in medicine and other high-risk work. His short essay, *How Complex Systems Fail*, was not written about software. Read it anyway. A system with retries, failover, caches and a team around it behaves much as it describes.

The point that changes how you work: your system contains faults right now. It runs because other parts, and people, cover for them.

```predict
q: According to Cook, what does it usually take to produce a serious failure in a well defended system?
options: ["One bad component", "One careless person", "Several small failures that combine"]
answer: 2
why: Defences block single faults. Catastrophe needs small failures to join, each needed and none enough on its own.
```

## Four points to keep

**Systems run degraded.** There are always latent faults: a replica that is behind, an alert that has been muted, a certificate nobody owns. Each looks minor, and most are.

**There is no single root cause.** A bad config, a missing limit and a dashboard that averaged away the spike were all needed. Choosing one to call the cause is a social decision about where to stop.

**Hindsight lies to you.** Once you know the ending, the warning signs look obvious. They arrived among a hundred other signals, to someone with other work to do.

**Change creates new failures.** Automating away a frequent small fault can introduce a rare large one. The failover that saves you from dead servers is also a thing that can fail over when nothing is wrong.

## Work as imagined, work as done

The runbook says one thing. The person at 3 a.m. does something slightly different, because the runbook assumed a healthy bastion host. Resilience researchers call these **work as imagined** and **work as done**, and the gap is where reliability is actually made.

Two views of safety follow. **Safety-I** aims for as few things as possible to go wrong, and studies failures. **Safety-II** aims at the system's ability to succeed under varying conditions, and also studies the ordinary days. The white paper by Hollnagel and colleagues presents them as complements. Keep your incident reviews. Add some curiosity about why last week was fine.

## What to do on Monday

- Ask the on-call engineer what they do by hand that no document mentions.
- After a near miss, or a risky change that went well, spend fifteen minutes on how.
- List the things that are broken and tolerated. Decide which you accept, in writing.
- When a fix adds a step or a check, ask what it couples together, and whether something could be removed instead.
- Practise on purpose, so that people know what the edge looks like. See [chaos with a hypothesis](/learn/observability/chaos-with-a-hypothesis).

The ability to adapt needs slack. A team at full load, with one person who understands the queue system, has no spare capacity to meet a surprise, however green the graphs are.

```size
small: Write down the three things only you know how to do. That list is your latent failure.
medium: Review one near miss or one smooth risky change a month, and rotate who handles operations so knowledge spreads.
large: Train people to interview for work as done, keep an archive of incident accounts, and protect slack and deep expertise when budgets are cut.
```

## Where it still bites

"No root cause" is not "no causes", and it is no excuse to fix nothing. Choose a few contributors that are cheap to change and change them.

Heroics look like resilience from outside. If the system stays up because one person repairs it nightly, you are consuming the margin, and the collapse will look sudden.

These ideas are a way of looking, drawn from observation of safety critical work. They do not come with a measured effect size for a web team.

## When to ignore this lesson

Some faults are simple. A null pointer on an empty list has a cause and a fix, so fix it and write a test. Save the wider inquiry for failures that crossed several parts, teams or defences.
