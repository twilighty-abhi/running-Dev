---
title: "Cloudflare: code was rolled out in stages, configuration was not"
summary: Two global outages in late 2025 showed the gap between how Cloudflare shipped software and how it shipped settings, and what it says it changed by May 2026.
order: 6
verified: 2026-12-31
sources:
  - title: "Cloudflare: Safe change at any scale (2025)"
    url: https://blog.cloudflare.com/safe-change-at-any-scale/
    note: Health Mediated Deployments for software
  - title: "Cloudflare: Quicksilver v2, part 2 (2025)"
    url: https://blog.cloudflare.com/quicksilver-v2-evolution-of-a-globally-distributed-key-value-store-part-2-of-2/
    note: The store that carries configuration to every server
  - title: "Cloudflare: 18 November 2025 outage"
    url: https://blog.cloudflare.com/18-november-2025-outage/
    note: The oversized feature file and the timeline
  - title: "Cloudflare: 5 December 2025 outage"
    url: https://blog.cloudflare.com/5-december-2025-outage/
    note: A second change through the global configuration system
  - title: "Cloudflare: Code Orange, Fail Small is complete (May 2026)"
    url: https://blog.cloudflare.com/code-orange-fail-small-complete/
    note: Snapstone, fail stale, cohorts, break glass, engineering rules
---

Cloudflare had a good system for releasing software. It watched service levels at each stage and reverted by itself. In November 2025 a data file took much of its network down without ever going through that system.

## What they built

A network where servers around the world run the same services, and Quicksilver, a replicated key-value store that carries settings to them. In 2025 it held billions of keys and served over 3 billion keys a second. Its job is to get a change everywhere quickly. That is what you want when blocking an attack and what you dread when the change is wrong.

## From commit to production

For software, a 2025 post describes Health Mediated Deployments. Each service states its signals, for example the share of requests returning 500 errors, with a threshold. At every stage of a rollout the system reads them and decides to continue, pause or revert.

Settings, rules and generated data files did not all go that way. Many went out globally within seconds.

## Who runs it

The service owners choose the signals that gate their own releases. The posts read for this page say little about on-call structure, so neither do we.

## When it breaks

**18 November 2025.** A change to database permissions made a query return duplicate rows. A file of bot detection features, rebuilt from that query and sent everywhere, roughly doubled in size. The proxy reading it had room reserved for 200 features, normal use being about 60, and crashed. Impact began at 11:28 UTC, the main impact was over by 14:30 and everything by 17:06. [Walk through it](/replays/cloudflare-november-2025).

**5 December 2025.** A change to switch off an internal firewall testing tool went through the global configuration system, which did not roll out gradually, and triggered a bug. About 28% of HTTP traffic was affected for about 25 minutes. The first fix was still in progress.

**What they say changed**, as of May 2026:

- A system called Snapstone packages configuration changes so they roll out in stages with health checks and automatic rollback.
- Where possible, a service that receives bad configuration keeps the last good one, which they call failing stale.
- Workers, their code-running product, is split into customer segments, and free customers receive changes first.
- Emergency access was rebuilt for 18 key services, and more than 200 people drilled it on 7 April 2026.
- Engineering rules were written down as a codex, mandatory and partly enforced by AI code review.

Whether this holds is something only the next few years can show.

## What you can copy

- **List every way behaviour can change in production.** Code, flags, rules, generated files, scheduled jobs. Ask of each: does it roll out in stages, and can it be undone? See [config is a deploy](/learn/safe-delivery/config-is-a-deploy).
- **Validate files you generate yourself** as if a stranger sent them: size, count, shape. Reject and keep the old one.
- **Decide per dependency what happens when it is wrong**: keep the old value, fail open, or fail closed. See [degrade or fall back](/learn/designing-for-failure/degrade-or-fall-back).
- **Test your emergency access** while nothing is wrong.
- **Publish a clear account of failures.** These posts are usable by strangers because they give times, numbers and the mistake.

The first two are an afternoon's work for a team of five. At fifty, add staged delivery for configuration with an automatic stop.

## What you should not

Do not build a global configuration store that reaches everything in seconds unless something needs that speed. A config file in the repository, deployed with the code, is slower and much safer.

Do not ship to free users first as a reflex. It is a business choice about who bears risk, and it needs enough of them to surface a fault.

Do not make every check fail open. A broken bot score can reasonably be skipped. A broken authorisation check cannot.
