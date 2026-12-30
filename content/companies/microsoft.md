---
title: "Microsoft: widen the audience in tiers, and write down who may skip them"
summary: The tiered rollout and hotfix rules Microsoft publishes, the machine that judges Azure rollouts, and the 2025 failure where health checks passed and the rollback copy was bad.
order: 5
verified: 2026-12-31
sources:
  - title: "Microsoft Learn: Safe deployment practices (Azure DevOps)"
    url: https://learn.microsoft.com/en-us/devops/operate/safe-deployment-practices
    note: Tiers, bake time, hotfix rules by severity
  - title: "Microsoft Learn: How Microsoft operates reliable systems with DevOps"
    url: https://learn.microsoft.com/en-us/devops/operate/how-microsoft-operates-devops
    note: Live site culture, feature flags, engineering owning incidents, alerting
  - title: "Microsoft Learn: How Microsoft plans with DevOps"
    url: https://learn.microsoft.com/en-us/devops/plan/how-microsoft-plans-devops
    note: Team size, feature and customer crews, bug cap
  - title: "Li et al: Gandalf, safe deployment in large-scale cloud infrastructure (NSDI 2020)"
    url: https://www.usenix.org/conference/nsdi20/presentation/li
    note: Automated judgement of Azure rollouts
  - title: "Azure Front Door: Implementing lessons learned following October outages (December 2025)"
    url: https://techcommunity.microsoft.com/blog/azurenetworkingblog/-/4479416
    note: Two incidents, why safe deployment missed them, the changes
---

Every staged rollout meets the same argument at 2 a.m.: this fix is urgent, can we skip the stages? Microsoft's Azure DevOps team answers it in advance, in public, by severity. That short table is worth more than most pipeline diagrams.

## What they built

Microsoft is many organisations, not one method. This page covers two published slices: how the Azure DevOps service team ships, and how parts of Azure guard infrastructure changes.

## From commit to production

The Azure DevOps documentation, as published in 2026, describes an example tier model used by a major team.

| Tier | Who gets it | What it is meant to find |
|---|---|---|
| 0 | Internal users | Most user-visible bugs |
| 1 | A small data centre, broad feature use | Areas the team tests less |
| 2 | A medium or large data centre, public accounts | Scale problems |
| 3 | Large internal accounts, a European data centre | Internal scale and international issues |
| 4 | Everyone else | The rest |

Between tiers there is bake time, the wait before widening. The guidance is that 24 hours is enough for most cases, as long as it includes peak use. Feature flags and user opt-in sit on top.

The emergency path: a Sev 0 fix, the worst kind, may go straight to the affected unit. A Sev 1 fix must pass tier 0 first. Everything else goes through every tier.

On the Azure infrastructure side, a 2020 paper describes Gandalf, a service that watches fault signals, works out which rollout is the likely cause, and decides whether it should continue. It had run for more than 18 months at the time.

## Who runs it

The team that builds the feature owns it in production, under what the company calls "live site first". Teams of 10 to 12 split each three week sprint into a feature crew and a customer crew that takes incidents and interruptions, and the roles rotate. There is also a bug cap: five times the number of engineers. Over it, feature work stops.

One test from their alerting guidance travels well: is this alert actionable? If not, it should not wake anyone.

## When it breaks

In October 2025 Azure Front Door, Microsoft's global entry point and content delivery service, had two incidents. Microsoft's December account of them is a lesson in the limits of staged rollout.

On 9 October, a manual clean-up of stuck data went around the protection layer that had been blocking it, and the bad data reached a latent defect. On 29 October, incompatible configuration data passed health checks at every stage because the crash happened later, in background work. Because the rollout looked healthy, it also replaced the "last known good" copy. The rollback target was broken too, and recovery was slow.

The published changes: processing made synchronous so a fault shows within 10 seconds at each stage, more stages and longer waits, no way for clean-up to skip them, and one-click return to any earlier good version. Configuration now takes about 45 minutes to propagate, up from 5 to 10. They paid for safety with speed, and said so.

## What you can copy

- **Write the hotfix rule today.** Which severity may skip which stage, and who decides.
- **Order your audiences.** Staff, then a tolerant group, then everyone.
- **Keep more than one known good version.** Do not mark a version good the moment it starts. Wait until it has done the slow work: the cron run, the cache refresh, the clean-up job.
- **Rotate an interrupt person** so that the others can finish something.
- **Set a bug cap** if defects pile up.

At five people, two stages and a written hotfix rule are enough. See [waves and bake time](/learn/safe-delivery/waves-and-bake-time) and [the way back](/learn/safe-delivery/way-back).

## What you should not

Do not build five tiers without five audiences. With one region and one cluster, tiers become ceremony and people learn to click through them.

Do not copy a 24 hour wait per tier onto a small product. The wait should be long enough to see your own traffic peak and slow jobs, no longer.

Do not build a system like Gandalf. It earns its keep when many rollouts run at once and nobody can tell which one caused the errors. If you ship one thing at a time, the answer is the thing you just shipped.
