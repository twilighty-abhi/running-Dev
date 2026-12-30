---
title: A small change is cheaper to find than to prevent
summary: Decide how small to cut work, how long a branch may live, and what to do with features that take weeks.
level: design
minutes: 8
verified: 2026-12-31
terms: [batch size, trunk-based development, branch by abstraction, dark launch]
models: [numbers-before-opinions, blast-radius]
check:
  - q: Each change has a 2% chance of breaking something. You ship 20 together. Roughly how likely is a broken release?
    options: ["About 2%", "About 10%", "About 33%", "About 90%"]
    answer: 2
    why: The release is clean only if all 20 are clean, and 0.98 to the power of 20 is about 0.67. That leaves 33%. And when it breaks, you have 20 suspects.
  - q: A feature needs three weeks of work. You want the team to merge daily. What do you do?
    options: ["Keep one branch and rebase it daily", "Merge finished slices that users cannot reach yet", "Ask for a longer review at the end", "Freeze the main branch for three weeks"]
    answer: 1
    why: Rebasing keeps your branch current but shows nobody else your work. Merging hidden slices integrates for real, and the feature is switched on when it is whole.
  - q: Why does a branch that lives two weeks hurt even when its own tests pass?
    options: ["Old branches run slower tests", "Main has moved since it was tested", "Git drops commits after a week", "Reviewers cannot open it"]
    answer: 1
    why: Green on a branch means green against the code it started from. Two changes can merge without a text conflict and still break each other.
sources:
  - title: "DORA: Trunk-based development"
    url: https://dora.dev/capabilities/trunk-based-development/
    note: Three or fewer active branches, merging daily, and branches that last hours
  - title: "DORA: Working in small batches"
    url: https://dora.dev/capabilities/working-in-small-batches/
    note: Why small batches predict delivery performance, and dark launching
  - title: "trunkbaseddevelopment.com"
    url: https://trunkbaseddevelopment.com/
    note: Short-lived branches, release branches, branch by abstraction, committing at least daily
  - title: "Google SRE book: Release Engineering"
    url: https://sre.google/sre-book/release-engineering/
    note: Frequent releases mean fewer changes between versions, which eases testing and troubleshooting
---
Teams respond to a bad release by testing harder before the next one. The next one then waits longer, carries more changes, and is harder to debug when it breaks.

Go the other way. Make each change small enough that when something fails, you already know what did it.

```predict
q: Each change has a 2% chance of causing a fault. You can release 20 changes one at a time, or all together on Friday. What is different about the total number of faults?
options: ["Releasing singly causes far fewer", "Roughly nothing, but each fault has one suspect", "Releasing together causes far fewer", "Releasing singly causes far more"]
answer: 1
why: The same 20 changes carry about the same risk either way. What changes is how many people a fault reaches before you find it, and how many places you have to look.
```

## The arithmetic of a batch

Suppose each change has a 2% chance of breaking something, independently of the others. A release of `n` changes is clean with probability `0.98 ^ n`.

| Changes per release | Chance it breaks something | Suspects when it does |
| --- | --- | --- |
| 1 | 2% | 1 |
| 5 | 10% | 5 |
| 20 | 33% | 20 |
| 50 | 64% | 50 |

Batching does not remove a single fault. It collects them into releases that fail often and are slow to diagnose. With 20 suspects, halving the list takes four or five build-and-deploy rounds. With one, you revert it.

The model is generous to the big batch. Real changes also break each other, and that only happens when they travel together.

## Branches that live for hours

Trunk-based development means everyone merges into one main branch at least once a day. A branch may exist, for review and for CI, but it belongs to one person or pair and lasts hours.

DORA's research links higher delivery performance to three habits: three or fewer active branches, merging to the main branch daily, and no code freezes or integration phases.

The reason is mechanical. A branch is tested against the main branch as it was when you left it. One person renames a function, another adds a call to the old name, Git merges both without complaint, and main no longer builds.

## Work that takes weeks

Small changes do not mean small features. It means shipping the parts in an order that keeps main releasable.

- **Hide it.** Build the API first and merge it unreachable, then the screens behind a [flag](/learn/safe-delivery/deploy-is-not-release). Running new code before users can see it is called a dark launch.
- **Branch in code, not in Git.** To replace a payment library, put an interface in front of the old one, move callers to the interface, add the new library behind it, then switch. Each step merges and deploys. This is branch by abstraction.
- **Split schema from code.** Database changes go out on their own, in [steps that both versions can live with](/learn/databases/expand-and-contract).

A useful test for any slice: could you release it today, unfinished feature and all, without anyone noticing? If yes, merge it.

```size
small: Commit to main, or open a pull request you merge the same day. You do not need a flag service. An `if` on an environment variable hides half-built work.
medium: Short branches, one reviewer, checks under ten minutes, and a promise that reviews happen within hours. Slow review is what makes branches long.
large: Add a merge queue when green pull requests start breaking main. Make flags and branch by abstraction normal tools, with owners and removal dates.
```

## Where it still bites

Review time decides batch size more than any rule does. If a pull request waits two days, people put more into each one. Fix the wait before you lecture anyone about size.

Small is not automatically safe. A one-line change to a retry count or a database index can take down everything. Size tells you where to look, not how much it can hurt.

Some splits are fake. Ten pull requests that only work when the last one lands are one big change in instalments, and the risk arrives all at once.

Release branches still earn their place when you ship software that customers install and you must patch old versions. Cut them late, fix on main first, and copy the fix across. Google's release process works this way.

## When to ignore this lesson

A library with outside contributors needs longer review and longer branches, because you cannot interrupt a stranger's week. A one-off data migration or a format change may need one carefully rehearsed step rather than twenty. And a prototype that nobody uses yet can have any branching model you like.
