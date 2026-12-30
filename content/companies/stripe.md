---
title: "Stripe: never change data in one step, and never break a caller"
summary: What Stripe has published about migrating live data and versioning its API, both of which a small team can copy, and what it has not published about deploys.
order: 9
verified: 2026-12-31
sources:
  - title: "Stripe: Online migrations at scale (2017)"
    url: https://stripe.com/blog/online-migrations
    note: The four step migration and comparing old and new reads
  - title: "Stripe: APIs as infrastructure, versioning (Brandur Leach, 2017)"
    url: https://stripe.com/blog/api-versioning
    note: Dated versions, pinned accounts, version change modules
  - title: "Stripe: How Stripe's document databases supported 99.999% uptime (2024)"
    url: https://stripe.dev/blog/how-stripes-document-databases-supported-99.999-uptime-with-zero-downtime-data-migrations
    note: DocDB scale and the chunk migration steps
  - title: "Stripe: Minions, one-shot end-to-end coding agents, part 2 (2026)"
    url: https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2
    note: Agent-written pull requests, human review, limits on CI rounds
---

A payments company cannot ask customers to stop while it changes a table, or to rewrite their integration because it renamed a field. Stripe's two best known posts are about exactly that. Both are from 2017, and both still work.

## What they built

An API whose old behaviour keeps working, and a way to move live data between shapes and between machines. The newer example is DocDB, an internal database service built on MongoDB. In 2024 Stripe said it served over five million queries a second across more than 2,000 shards.

## From commit to production

Stripe has not published a detailed account of its deploy pipeline that we could find and read, so we do not describe one. What it has published is how risky changes are split up.

The 2017 migration post moves hundreds of millions of subscription records in four steps:

| Step | Writes | Reads |
|---|---|---|
| 1 | Both old and new, then backfill the past | Old |
| 2 | Both | Moved to new, after comparing |
| 3 | New first | New |
| 4 | New only, old data deleted | New |

Each step is deployed and checked before the next. Before moving reads, they used GitHub's Scientist library to run the old and new query side by side and raise an alert when answers differed. The backfill was worked out from database snapshots, so finding the records did not load production.

DocDB moves data between shards with the same logic made into a machine: copy, keep replicating, check correctness, switch traffic, clean up. The switch takes under two seconds, and requests that fail during it succeed on retry. In 2023 they moved 1.5 petabytes this way and cut the shard count by about three quarters.

## Who runs it

The posts credit product and database teams with their own work. They say little about on-call or incident process, so this page does not either.

A 2026 post shows a newer contributor. More than 1,300 pull requests a week were written entirely by Stripe's coding agents, and a person reviewed every one. The agents run on the same development machines as engineers, without access to production, and get at most two rounds of full CI before handing back to a human. See [agents in the pipeline](/learn/security/agents-in-the-pipeline).

## When it breaks

This page has no public Stripe outage to teach from, so it offers the failure the method guards against. A rename done in one deploy breaks old processes still running during the rollout, and cannot be rolled back once new data is written. See [expand and contract](/learn/databases/expand-and-contract).

The API side has the same idea. Each version is named by its date, and an account is pinned to the version current when it first called. A breaking change is written as a small module that turns a new response back into the old shape. The main code only knows the newest one.

## What you can copy

- **The four steps**, for any column or store that live code reads. At your size each step is one small pull request.
- **Compare before you switch.** Log both answers for a day and count the differences.
- **Guard the old path** so that anything still using it fails loudly in tests and shows up in logs.
- **Make changes to your API additive** for as long as you can.
- **Give agents the same gates as people**, a capped number of retries and no production access.

A team of five needs the first three and a habit of not renaming things.

## What you should not

Do not add dated versions to an API whose only client is your own web app. Deploy both together and keep the old field for one release. Versioning modules pay off when strangers depend on you for years.

Do not build a data movement service. Your database's replication and a short maintenance window may be enough, and a [rehearsed schema change](/learn/databases/locks-that-stop-the-world) costs less than a platform.

Do not run a four step migration on a table with a thousand rows and no traffic at night. Take the lock, change it, and go home.
