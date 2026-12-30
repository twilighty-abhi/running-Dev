---
title: Declare early, change one thing at a time, and let one person decide
summary: Run an incident with named roles, a steady loop and updates people can rely on.
level: operate
minutes: 9
verified: 2026-12-31
terms: [incident commander, severity, status page, mitigation, IMAG, roles]
models: [undo-first, one-change-at-a-time, what-changed]
check:
  - q: Three engineers are each making changes to fix the same outage. Errors drop. What is the problem?
    options: ["Nothing, it worked", "Nobody knows which change helped, or whether another is now doing harm", "Three people is too few", "They should have waited for the root cause"]
    answer: 1
    why: Parallel changes destroy the evidence and can collide. One change at a time, announced, with someone watching the result.
  - q: You cannot decide whether an incident is severity 1 or 2. What do you do?
    options: ["Debate it until everyone agrees", "Choose the lower one to avoid alarming people", "Take the higher one and settle it in the review", "Leave severity empty"]
    answer: 2
    why: PagerDuty's guidance is to treat it as the higher level. Downgrading costs a little embarrassment. Under-reacting costs time you cannot get back.
  - q: The incident commander is the only person who knows the database well. What should happen?
    options: ["The commander debugs and also coordinates", "Hand command to someone else, and let the expert investigate", "Wait until the expert is free to command", "Run without a commander"]
    answer: 1
    why: A commander who is deep in a query has stopped watching the whole. Command is a role that can be handed over, and expertise is needed on the problem.
sources:
  - title: "Google SRE Workbook: Incident Response"
    url: https://sre.google/workbook/incident-response/
    note: Roles, the three Cs, declaring early, mitigate first, the GKE and Google Home cases
  - title: "PagerDuty Incident Response: Incident Commander training"
    url: https://response.pagerduty.com/training/incident_commander/
    note: The loop, strong objections, naming a person and a time box, handover
  - title: "PagerDuty Incident Response: Severity levels"
    url: https://response.pagerduty.com/before/severity_levels/
    note: Levels and treating doubt as the higher one
  - title: "Cloudflare: 18 November 2025 outage"
    url: https://blog.cloudflare.com/18-november-2025-outage/
    note: The status page failing by coincidence and the suspicion of an attack
---
The expensive part of many incidents is the hour before anyone takes charge. People investigate alone, repeat each other's checks, and change things without saying so.

The fix is small and boring: declare, name a commander, and agree who may touch production. Do it for anything that needs more than one person.

```predict
q: In one of Google's published cases, cluster creation failed for about 6 hours 40 minutes. How long after the first page was a formal response structure put in place?
options: ["Ten minutes", "About two hours", "It never was"]
answer: 1
why: Responders followed their own leads until then. The incident was declared quickly, but declaring is not the same as organising.
```

## The roles

Google's version (IMAG) comes from the system firefighters use.

| Role | Does | Does not |
|---|---|---|
| Incident commander | keeps the picture, delegates, decides | debug |
| Operations lead | changes the system | change it without saying so |
| Communications lead | updates staff and customers | guess |

The commander holds every role not yet given away. With two people, one commands and communicates, the other works. Add a scribe when you can.

## Severity sets the response

Write three or four levels in terms of customer harm, before you need them. "Customers cannot pay" is a level. "Database problem" is not. Each level says who is woken, who is told and how often. When in doubt, take the higher one.

## The loop

PagerDuty's commander training gives a cycle: size up, stabilise, update, verify, and repeat.

- **Assess impact first.** Who is hurt, how many, since when.
- **Mitigate before you explain.** Roll back, drain a bad zone, switch off a flag, add capacity. These need only a rough idea of where the fault is. Test them on a calm day.
- **One change at a time**, announced before and checked after.
- **Name a person and a time.** "Priya, check the payment provider's status, report back in five minutes." "Can someone look" means nobody.
- **Ask "are there any strong objections?"** and not "does everyone agree?".

A workable decision now usually beats a perfect one later.

## Say something, on a schedule

Post early with what customers see, what you are doing and when you will next write. Keep that time even if nothing changed. Do not publish a cause you have not confirmed. One voice, one place.

Host the status page somewhere that does not fail with you. During Cloudflare's outage of November 2025 its status page, hosted elsewhere, failed at the same moment by coincidence, and responders briefly suspected an attack. Independent hosting lowers the risk and does not remove it.

Hand over out loud: brief the new commander, then tell the room. A senior person joining the call does not become commander by arriving.

```size
small: You are every role. Keep a timestamped note, fix the obvious, tell customers in one honest message.
medium: A written one-page process, a chat channel per incident, a commander who is not the person debugging, a status page.
large: Trained commanders on their own rota, defined severities, a communications lead, executive updates on a fixed cadence, and drills.
```

## Where it still bites

Process can become theatre. Fifteen people on a call for a small fault slows the two who can fix it. The commander should send people away.

Rolling back is not always safe, for instance after a data format change. Know which releases cannot be undone before you release them.

## When to ignore this lesson

A fault one person can fix in ten minutes with no customer harm needs a note, not a commander. Declare the moment it needs a second person or a customer notices.

Read next: [on-call people can live with](/learn/observability/on-call-people-can-live-with) and [reviews that change something](/learn/observability/reviews-that-change-something).
