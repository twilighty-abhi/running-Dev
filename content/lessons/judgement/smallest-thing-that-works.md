---
title: The right size is the cheapest design that meets a written need
summary: Write down what the system must do, then justify every part against a failure it prevents.
level: design
minutes: 8
verified: 2026-12-31
terms: [right-sizing, over-engineering, YAGNI, complexity, requirements]
models: [smallest-version, count-the-pagers]
check:
  - q: A team wants to add a cache before launch. Nobody has measured the database. What is the strongest reason to wait?
    options: ["Caches are slow to set up", "No named need yet, and it adds something that can be stale or down", "A cache only helps with writes", "Managed caches are not reliable enough"]
    answer: 1
    why: A cache is a part with its own failures, such as stale answers and a stampede when it empties. Without a measured read load there is nothing to set against that cost.
  - q: An internal tool has 200 users and no stated availability target. Which question comes first?
    options: ["Which orchestrator will run it", "How long it may be down, and how much data may be lost", "How it will reach a million users", "Whether it should be split into services"]
    answer: 1
    why: Those two answers decide most of the design. Without them every extra part can be argued for, and none can be argued against.
  - q: Which of these is not covered by "you aren't gonna need it"?
    options: ["A plugin system for partners you do not have", "A second region for a market you might enter", "Tests that make the code safe to change", "A queue for load that has not appeared"]
    answer: 2
    why: The rule is about features built for a presumed future. Work that keeps the code easy to change is what lets you add those features later.
sources:
  - title: "Dan McKinley: Choose Boring Technology"
    url: https://mcfunley.com/choose-boring-technology
    note: The long-run cost of operating a technology, and solving a problem with what you already run
  - title: "Martin Fowler: Yagni"
    url: https://martinfowler.com/bliki/Yagni.html
    note: The cost of building presumed features, and what the rule does not cover
  - title: "Nick Craver: Stack Overflow, the architecture, 2016 edition"
    url: https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/
    note: A very large site on a short parts list, with redundancy everywhere
---
Most arguments about architecture are arguments about a system nobody has described. One person is designing for the users you have, another for the users in the pitch deck, and both sound reasonable.

Write the need down first. Then the right size stops being a matter of taste. It is the cheapest design that meets the need, counting both the bill and the hours it takes to keep alive.

```predict
q: Your app has 2,000 daily users. Someone proposes three services, a message broker and Kubernetes. Each part is well understood by the industry. What is the biggest cost?
options: ["The cloud bill for the extra machines", "Running, upgrading and debugging the parts for years", "The time to write the first version", "The network latency between services"]
answer: 1
why: At this size the machines are cheap. The attention is not. Every part must be patched, monitored, backed up and understood by someone who also has features to ship.
```

## Five lines that settle the argument

Before anyone draws a box, answer these:

1. How many people use it in a day, and how many at the busiest minute?
2. How long may it be down before someone is harmed or money is lost?
3. How much recent data may you lose?
4. How fast must the main action feel?
5. Who will run it, and how many of them are there?

Rough answers are fine. "An hour of downtime at night is acceptable, losing a paid order is not" already rules out a lot of designs, in both directions. It says you do not need a second region. It also says that a nightly backup is not enough, because a day of orders is far more than none.

## Every part has two prices

The first price is on the invoice. The second is paid in attention: upgrades, alerts, backups, access control, and a person who knows what the thing does when it is sick. Dan McKinley's argument for boring technology is that this second price dominates over the life of a system, and that the failure modes of new tools are the least known.

So for each part, write one sentence: "without this, the following goes wrong for these people". If you cannot finish it, leave the part out. If the sentence is about a day that has not come, write down the signal that would tell you it is coming, and leave the part out until then.

Small does not mean fragile. On a day in February 2016, Stack Overflow's load balancers took about 209 million HTTP requests with a parts list that fits in a paragraph: a handful of web, database, cache and search servers. What that list also shows is that each had a partner. They were frugal about kinds of thing, not about copies.

## Too little is also the wrong size

The cheapest design that meets the need is often not the cheapest design. A single server with no tested backup costs less than the right answer and fails the second line above. A shop that loses every order placed at lunch because one machine rebooted was under-built, however tidy the diagram looked.

Run the five lines, then try [sizing a system](/labs/size-this-system) and watch both kinds of mistake show up.

```size
small: One application and one database, on a PaaS or one small server. Backups kept elsewhere and restored once. A deploy you can undo. Nothing else until something hurts.
medium: Two app instances, a managed database with a standby, a few alerts that reach a person, and a written restore. Still one codebase.
large: Several parts are now justified, each by a measured limit or a team that is blocked. Keep a list of what each one is for, and review it once a year.
```

## Where it goes wrong

The need on paper can be wrong. A launch, a large customer or a regulator can change line two overnight, so revisit the five lines when the business changes and not only when the system hurts.

"Cheapest" can also be gamed. A design is not cheap because you left out the work of restoring it, or because one tired person carries it in their head. Count their hours.

## When to ignore this lesson

If you are building to learn, build whatever teaches you the most, somewhere that no customer depends on it. Kubernetes on a spare mini PC is a fine way to spend a weekend.

And some things are worth having before the need is written down, because adding them later means changing every row or every client. Those are the subject of [day-one decisions](/learn/judgement/day-one-decisions).
