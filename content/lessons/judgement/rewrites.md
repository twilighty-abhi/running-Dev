---
title: A rewrite starts by throwing away what you learned
summary: Know why big rewrites go wrong, the few times they are right, and how to replace a system while it runs.
level: expert
minutes: 9
verified: 2026-12-31
terms: [rewrite, strangler fig, big bang, migration, legacy system, rollback]
models: [one-way-door, chestertons-fence, one-change-at-a-time]
check:
  - q: An old module has many odd special cases that nobody can explain. What is the main risk in rewriting it from the description of what it should do?
    options: ["The new code will be longer", "Old bug fixes get lost", "The new language will be slower", "The tests will run too fast"]
    answer: 1
    why: Each odd branch may answer a real failure. A rewrite from the intended behaviour drops them, and users find them again one at a time.
  - q: Which plan is safest for replacing a billing system?
    options: ["Freeze features and switch over in one weekend", "Move one invoice type at a time, comparing results, with a way back", "Run both and let each team choose", "Rewrite it and test at the end"]
    answer: 1
    why: A slice can be checked against the old system with real data and sent back if wrong. One switch risks every customer at once with no rehearsal.
  - q: What should be true before launching a replacement to everyone at once?
    options: ["The team is tired of waiting", "You know its capacity under load and can go back", "The old servers are already reused", "The code is cleaner"]
    answer: 1
    why: Digg launched without either, having reassigned the old servers. Cleaner code says nothing about whether it will carry the load.
sources:
  - title: "Joel Spolsky: Things You Should Never Do, Part I (2000)"
    url: https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/
    note: The Netscape rewrite, and why working code holds knowledge
  - title: "Will Larson: Digg's v4 launch, an optimism born of necessity"
    url: https://lethain.com/digg-v4/
    note: A first-hand account of a rewrite launched without capacity or a way back
  - title: "Twitter: New Tweets per second record, and how (2013, archived)"
    url: https://web.archive.org/web/20231229172520/https://blog.twitter.com/engineering/en_us/a/2013/new-tweets-per-second-record-and-how
    note: A re-architecture after success, and what it bought
  - title: "Martin Fowler: Strangler Fig Application"
    url: https://martinfowler.com/bliki/StranglerFigApplication.html
    note: Replacing gradually, and why big replacements often fail
---
Old code is ugly for a reason, and the reason is usually that it met real users. Joel Spolsky made the case in 2000 after Netscape went almost three years without a major release while rewriting their browser: the strange lines are bug fixes, and throwing them away throws away the work of finding them.

The pull to start again is strong anyway, because writing code is more fun than reading it.

```predict
q: A team has rebuilt their site over nearly two years and is about to launch. They have little capacity data and have already started reusing the old servers. What is their biggest problem?
options: ["The design may look unfamiliar", "They cannot go back if it fails", "The code has not been reviewed twice", "The launch is on a weekday"]
answer: 1
why: This was Digg v4. When the new site did not come up properly there was no rollback plan, so the only direction was forward.
```

## Digg v4

Digg launched a complete rewrite in 2010 with a new data store and a new personalised feed. By Will Larson's account, capacity planning was handed over a week before, the old servers were reimaged for the new stack, and the site staggered under load. Personalised pages stayed broken for days.

His conclusion is worth keeping whole. He thinks launching was right, because the business was failing and needed a last swing. He thinks the way it was launched was reckless. A new design, new storage, new features and no way back all arrived on one day.

## Twitter: rewriting after winning

Twitter's Ruby front ends were handling 200 to 300 requests a second per host, and storage had a single master. After the 2010 World Cup they moved to services on the Java virtual machine and reported 10 to 20 thousand requests a second per host. That was a rewrite, and it worked.

Note the order. The simple first system is why there was a successful product to rewrite. They had measured limits, a large team and years. It was also not free: their own post describes the new system as more complex and needing new tools to run it.

## Growing out of a design

The alternative is to replace a system from the edges:

1. Find a slice with a clear entrance: a route, a job, a report.
2. Put something in front that can send that slice either way.
3. Build the new version. Run both and compare answers where you can.
4. Move traffic a little at a time. Keep the way back.
5. Delete the old code. Then choose the next slice.

Fowler calls this a strangler fig. It needs temporary glue that you will later delete, which feels wasteful and is the price of being able to stop. It also delivers something after months and not only at the end.

The hard part is data. Two systems writing the same records need one owner at every moment. Move reads first, then writes, and never let both be the source of truth.

```size
small: Rewriting a few thousand lines is fine. Keep the old version deployable for a week.
medium: Replace route by route behind your load balancer. Do not freeze features for longer than a few weeks.
large: A replacement is a programme with an owner and a date for deleting the old system. Half-finished migrations are the worst outcome, because you run both for ever.
```

## Where it bites

Strangling can stall. The easy slices move, the hard core stays, and now there are two systems. Move one hard slice early to learn what it costs.

## When to ignore this lesson

Rewrite when the platform is gone or unsupported, when the old system is small enough to hold in one head, or when it is a prototype that was always meant to be thrown away. Say which of these it is before you start.
