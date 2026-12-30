---
title: "Shopify: keep the monolith, split the data, rehearse the peak all year"
summary: How Shopify has described its modular Rails application, its pods, its merge queue and its preparation for Black Friday, and what a small shop can take.
order: 8
verified: 2026-12-31
sources:
  - title: "Shopify: Under deconstruction, the state of Shopify's monolith (2020)"
    url: https://shopify.engineering/shopify-monolith
    note: Components, boundary checks, when a service is split out
  - title: "Shopify: A pods architecture to allow Shopify to scale (2018)"
    url: https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale
    note: Isolated datastores per group of shops, moving a pod
  - title: "Shopify: Successfully merging the work of 1000+ developers (2019)"
    url: https://shopify.engineering/successfully-merging-work-1000-developers
    note: Merge queue and batch size
  - title: "Shopify: Software release culture at Shopify (2020)"
    url: https://shopify.engineering/software-release-culture-shopify
    note: Canary share and wait, flags, emergency path
  - title: "Shopify: BFCM readiness 2025"
    url: https://shopify.engineering/bfcm-readiness-2025
    note: Scale tests, fire drills, fault injection, resiliency matrix
---

Shopify's busiest weekend has a known date. That changes the work: readiness is not a feeling but a calendar, and the company starts on it in spring.

## What they built

One large Ruby on Rails application, split inside into components, and a data layer split into pods.

The 2020 account counts 37 components and a static checker, Packwerk, that can reject a pull request that reaches across a boundary it should not. About a third of components used it then. Shopify did split some work into separate services, such as storefront rendering and card vaulting, each for a stated reason. See [monolith or services](/learn/judgement/monolith-or-services).

A pod, as described in 2018, is a set of shops on their own isolated datastores. A failure in one pod's database stays there. Web servers and job workers are shared, and a tool could move a pod to its recovery site in about a minute. See [cells](/learn/designing-for-failure/cells-and-shuffle-sharding).

## From commit to production

Developers type `/shipit` on a pull request. A merge queue tests it with main before it lands, in small batches: the 2019 post settled on at most 8 pull requests per deploy.

In the 2020 account a canary then takes a random 5% of requests for 10 minutes. If nobody stops it and automated analysis raises no alert, it goes to everyone. New features often hide behind flags that can be turned on per shop. One emergency command skips the checks, and it is the only such path.

## Who runs it

Developers own their change, watch their own metrics, and fix forward or revert. A production engineering team watches the system as a whole.

## When it breaks

The most useful thing Shopify publishes is how it tries to break itself first. For 2025:

- Bimonthly fire drills at 150% of the previous Black Friday load.
- Five large load tests from April to October, the last at 200 million requests a minute, using a tool that walks through browsing, carts and checkout.
- Game days on the paths that earn money, with faults injected between services by Toxiproxy, their open source tool.
- A resiliency matrix: for each service, how it can fail, how to recover, which playbook, who is on call.

One finding applies to anyone. Adding logged-in buyers to the load test exposed rate limits that anonymous traffic never touched. A test that only loads the front page measures your cache.

## What you can copy

- **Write the resiliency matrix.** A spreadsheet with service, failure, user effect, recovery step and owner. A team of five can do it in an afternoon.
- **Load test the journey that takes money**, logged in, with writes. See [load tests](/learn/observability/load-tests-and-capacity).
- **Test above your last peak.** Take last year's, add your growth, add a margin.
- **Inject slowness, not only failure.** Toxiproxy runs on a laptop. A dependency that answers in 30 seconds hurts more than one that is down.
- **Enforce boundaries in CI** before you consider splitting the application.

## What you should not

Do not shard by customer until one database, tuned and on a bigger machine, is near its limit. Pods bring routing, moving tools and cross-pod reporting. Keep the customer id on every row so the choice stays open. See [build the seams](/learn/judgement/build-the-seams).

Do not copy five load tests a year. If you have one peak, run one test early enough to fix what it finds, and a second to prove the fix.

Do not copy a 10 minute canary if your traffic is small. It is long enough at their volume and may see nothing at yours.
