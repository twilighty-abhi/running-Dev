---
title: A migration is finished when the old system is switched off
summary: Run a platform migration in three phases, stop new use of the old thing first, and staff the tail before you announce a date.
level: expert
minutes: 10
verified: 2026-12-31
terms: [migration, deprecation, compulsory deprecation, advisory deprecation, ratchet, long tail]
models: [find-the-constraint, one-change-at-a-time]
check:
  - q: Teams are slowly moving off an old pipeline, while new services keep being created on it. What do you do first?
    options: ["Set a deadline for everyone", "Stop new use of the old pipeline", "Build more features into the new one", "Delete the old pipeline"]
    answer: 1
    why: Until new use stops, you can migrate all year and end with more on the old system than you started with.
  - q: Which team should you migrate first?
    options: ["The one with the simplest service", "The one with the hardest case that will work with you", "The one that complains least", "Your own platform team only"]
    answer: 1
    why: Easy moves hide the problems that will block you at 60 percent.
  - q: A deadline is announced, nobody is assigned to help teams move, and there is no consequence for missing it. What is this in practice?
    options: ["A compulsory deprecation", "An advisory deprecation with a date on it", "A ratchet", "A finished migration"]
    answer: 1
    why: Without help and enforcement the date is a hope. Users learn that the next date is one too.
sources:
  - title: "Will Larson: Migrations, the sole scalable fix to tech debt"
    url: https://lethain.com/migrations/
    note: Derisk, enable and finish
  - title: "Software Engineering at Google, chapter 15: Deprecation"
    url: https://abseil.io/resources/swe-book/html/ch15.html
    note: Advisory and compulsory deprecation, staffing, enforcement and preventing backsliding
  - title: "Spotify Engineering: Tech migrations, the Spotify way"
    url: https://engineering.atspotify.com/2020/6/tech-migrations-the-spotify-way
    note: A company-wide migration map, a product manager per migration and automated pull requests
---
A platform changes what is underneath other people's work, so sooner or later it asks them all to move. Half a migration is the worst state there is: two systems to run, two sets of documentation, and teams that now doubt your next announcement.

```predict
q: 200 services must move. After three months 120 have moved, at a steady 40 a month. When will you finish?
options: ["In about two more months", "Much later, or never without extra work", "In about three more months"]
answer: 1
why: The first 120 were the easy ones. The 80 left include the odd, the unowned and the critical, and the monthly rate will not hold.
```

## Derisk

Write the design and take it to the teams you expect to suffer most. Then work beside one or two of them until they have moved. Will Larson's advice, from migrations at Uber and Stripe, is not to start with the easy ones, because they give a false sense of security. If the new system cannot run the batch job with the strange network needs, find out now.

## Enable

Do the work for people where you can. Larson suggests automating the easy 90 percent before you create a ticket for anyone. For the rest, give self-service tools, steps that can be undone, and documentation you have watched someone follow.

## Finish

**First, stop new use.** A ratchet is a check that lets old uses stay and refuses new ones:

```bash
#!/usr/bin/env bash
set -euo pipefail
new=$(comm -13 \
  <(sort legacy-allowed.txt) \
  <({ git grep -l 'ci-legacy/' -- '*/.github/workflows/*' || true; } | sort))
if [ -n "$new" ]; then
  printf 'New use of the old pipeline:\n%s\n' "$new" >&2
  exit 1
fi
```

It assumes one repository holding many services, with today's users listed in `legacy-allowed.txt`. Shrink that file as they move, and it shows your progress too.

Then make the remaining work visible by team, to managers as well, since a team that has not moved usually has not been told it comes first. For the last few, move them yourself.

## Say which kind it is

*Software Engineering at Google* separates two kinds of deprecation. **Advisory** has no deadline and no support: it works when the new thing is far better, and rarely finishes the job alone. **Compulsory** has a removal date and a way to enforce it. The book argues that compulsory ones should be staffed by a team that sees them through, or users experience them as an unfunded order.

The same chapter warns that an organisation can absorb only so much deprecation at once. Spotify keeps one company-wide map of migrations with agreed priorities, gives each a product manager, and sends automated pull requests where it cannot make a change invisibly.

## A date people believe

Announce a date after the hardest cases have moved, not before. Publish how to get an exception, who grants it and when it expires. Keep the rollback to the old system until the new one has survived a busy period. Then delete the old one and say so.

```size
small: Move everything in one week. Do not run two systems.
medium: One owner, a list of services in a file, a ratchet in CI, and the platform owner opening the pull requests.
large: A named product owner, a public burndown, automated changes, a limit on concurrent migrations, and engineers assigned to the tail from the start.
```

## Where it still bites

Unowned services never answer. Decide early who owns orphans, or the answer will be you, at the deadline.

Old systems have behaviour nobody listed. Someone depends on the log format, the fixed IP or the slow startup. Turn it off for an hour on purpose, with warning, before you turn it off for good.

## When to ignore this lesson

If the old system is cheap to run, safe and nobody is blocked by it, leave it. Freeze it to new users and let services retire on their own. Not everything old has to move.
