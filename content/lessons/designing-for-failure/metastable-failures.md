---
title: Removing what started the outage may not end it
summary: Tell a trigger from the loop that keeps a system down, break the loop first, and find the loops before they find you.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [metastable failure, sustaining effect, congestion collapse, cascading failure]
models: [trigger-or-loop, undo-first]
check:
  - q: A bad release is rolled back. The database stays at 100% and errors stay high, with traffic at its usual level. What is the most likely explanation?
    options: ["The rollback did not apply", "Something created by the failure, such as retries, is now keeping it busy", "The database needs more disk", "Traffic is higher than it looks on the graph"]
    answer: 1
    why: The trigger is gone and the state remains, which is the signature of a sustaining loop. Confirm the version, then compare requests reaching the database with requests people made.
  - q: Which action breaks a retry loop most directly?
    options: ["Restarting the database", "Adding application servers", "Letting in less traffic for a while", "Raising client timeouts during the incident"]
    answer: 2
    why: Less admitted work means fewer failures, which means fewer retries. More app servers push harder on the full part, and a restart empties caches.
  - q: A database can serve 300 queries a second. A cache with a 90% hit rate sits in front, and you serve 2,000 requests a second. Why is this fragile?
    options: ["Caches are slow", "The hit rate is too high to be measured", "Without the cache the database would receive 2,000 a second and could not refill it", "The database will run out of connections when the cache is warm"]
    answer: 2
    why: Normal load on the database is 200. Cold, it is nearly seven times its capacity, and queries that time out never fill the cache.
sources:
  - title: "Bronson and others: Metastable Failures in Distributed Systems (HotOS 2021)"
    url: https://sigops.org/s/conferences/hotos/2021/papers/hotos21-s11-bronson.pdf
    note: Stable, vulnerable and metastable states, retry and cache examples
  - title: "Huang and others: Metastable Failures in the Wild (OSDI 2022)"
    url: https://www.usenix.org/system/files/osdi22-huang-lexiang.pdf
    note: Triggers, sustaining effects and mitigations across public incidents
  - title: "AWS: Summary of the October 2025 us-east-1 disruption"
    url: https://aws.amazon.com/message/101925/
    note: Droplet leases timing out faster than they could be renewed
  - title: "AWS: Summary of the December 2021 us-east-1 event"
    url: https://aws.amazon.com/message/12721/
    note: Connection retries sustaining network congestion
---
The bad release is rolled back. The graphs do not move. This is the moment an incident gets long, because everyone keeps looking for something wrong with the thing that was already fixed.

Some failures feed themselves. The system is busy because it is failing, and it is failing because it is busy.

```predict
q: Demand is steady at 900 requests a second. The database handles 1,000. Every failed request is retried up to three more times. A slow query cuts capacity to 600 for five minutes and is then reverted. What happens next?
options: ["It recovers at once, since 900 is below 1,000", "It recovers slowly as the queue drains", "It stays down, because the database now receives several times 900", "The database crashes and restarts clean"]
answer: 2
why: While most calls fail, 900 wanted requests arrive as up to 3,600. That is far over 1,000, so most keep failing, so they keep being retried.
```

That is [the lunch-time retry storm](/incident/retry-storm). If you have played it, this is what you saw. If not, play it first and come back.

## Trigger and loop

The trigger starts the failure: a release, a lost network link, a spike. The sustaining effect keeps it going. They need different repairs.

The 2021 paper that named these describes three states. Stable: a knock passes. Vulnerable: everything works and graphs are green, but a big enough knock will not pass. Metastable: stuck, with almost no useful work being done, until something forceful changes.

The unkind part is that the vulnerable state is often where the money is saved. A high cache hit rate lets you buy a smaller database. You run there for years.

```scene
caption: The trigger has gone, and the loop between failed requests and retries remains.
nodes:
  users: { k: people, at: [1, 8], n: "900 a second" }
  app: { k: server, at: [6, 8], n: App, s: slow, tag: retrying }
  db: { k: db, at: [11, 8], n: Database, s: hot, tag: "3,600 arriving" }
links: [[users, app], [app, db, bad], [db, app, back]]
```

## The arithmetic of getting out

In the incident, the rollback restores capacity to 1,000. Load is still up to 3,600. Now admit only 30% of visitors: 270 requests, and even if every one is retried three times, about 1,080. That is barely over capacity, so some succeed, so retries fall, so load drops towards 270. Then raise it to 60%, then all of it.

Nothing about the database changed between "stuck" and "fine". Only the amount of work did. It is also why the other buttons in that incident hurt: more app servers push harder on the full part, and a database restart throws away its cache.

## Where loops come from

A study of public incidents (OSDI 2022) found retries to be the sustaining effect in more than half of the cases it listed, and load shedding used to recover in more than 55%. About 45% of triggers were engineering mistakes such as a bad config or release, and about 35% load spikes.

Other loops have the same shape. A cache empties, the database slows, queries time out before they can refill it: that is [the cold cache incident](/incident/cold-cache). Clients reconnect all at once. A health check removes slow servers and their share lands on the rest. In AWS's October 2025 disruption, the system that holds leases on physical servers faced so many expired at once that renewals timed out before completing, and it needed throttling and restarts to get out. In [Google Cloud's June 2025 outage](/replays/google-cloud-june-2025), tasks restarting together without randomised backoff swamped their own database. In December 2021, connection attempts and retries kept a network link congested, and a back-off that should have protected it had a latent fault.

## Before it happens

Ask of every dependency: if it were slow for ten minutes, what would my system do more of? Then cap that thing with [a retry budget](/learn/designing-for-failure/retries-without-self-harm), [a queue limit](/learn/designing-for-failure/load-shedding), reconnect jitter, or one cache fill per key. And keep a switch that lets in a fraction of traffic. Test it on a quiet day.

```size
small: Retries with a limit, and a way to show a holding page. You will recover by turning it on for five minutes.
medium: A retry budget, a cap on concurrent work and a traffic dial at the load balancer. Run one load test past breaking and watch whether it comes back.
large: "Recovery is designed: admission control per service, ramp plans for cold starts, and drills that remove a cache or a dependency under real load."
```

## Where it still bites

The loop may cross services you do not own, including your customers' code. The trigger may still be there: check before you blame a loop. Ramping back can tip you over again if caches are still cold, so watch one step before taking the next. And admitting 30% means turning most people away on purpose, which someone with authority should have agreed to in advance.

## When to ignore this

A small system with slack, one retrying client and no cache it depends on will usually recover by itself. Do not build admission control for it. Do learn the question, because it costs nothing during an incident: if the trigger is gone, is it getting better?
