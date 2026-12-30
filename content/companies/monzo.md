---
title: "Monzo: thousands of small services survive because they are all built the same way"
summary: How a UK bank described deploying over 100 times a day, rolling back automatically and putting teams on call for their own services.
order: 14
verified: 2026-12-31
sources:
  - title: "Monzo: How we deploy to production over 100 times a day (2022)"
    url: https://monzo.com/blog/2022/05/16/how-we-deploy-to-production-over-100-times-a-day
    note: One review, one command, standardisation, service tiers
  - title: "Monzo: Argo Rollouts at scale (2022)"
    url: https://monzo.com/blog/2022/11/02/argo-rollouts-at-scale
    note: Automated rollback rules and the gradual migration
  - title: "Monzo: Scaling our on-call process (2022)"
    url: https://monzo.com/blog/2022-02-24/scaling-our-on-call-process
    note: Team owned on-call and technical incident managers
  - title: "Monzo: Why Monzo wasn't working on July 29th (2019)"
    url: https://monzo.com/blog/2019/09/08/why-monzo-wasnt-working-on-july-29th
    note: The Cassandra scale-up outage
---

A bank with over two thousand microservices sounds like a warning. What made it workable in Monzo's account is not the number. It is that the services are alike.

## What they built

In 2022 Monzo reported more than 2,000 services, with a strong preference for consistent technology and shared libraries. When every service is built the same way, one tool can deploy them all, one set of default alerts covers them, and an engineer can read a service they have never seen.

## From commit to production

The May 2022 account is short, which is the point. A change needs one review from an engineer on the owning team. It is merged, then deployed to staging and to production, each with a single command. Changes to critical services, which are marked by tier, get extra warnings. That added up to over 100 production deploys a day, and they were aiming for 200.

Six months later they described automated rollback with Argo Rollouts across the estate. The rules follow their generic alerts: an RPC error rate above 20%, any panic or crash, a large spike in database errors. Because services are uniform, the same rules apply nearly everywhere. The first version rolled out all pods and then judged them, with gradual traffic shifting still planned.

The move itself is worth copying. A tool migrated services in daily batches, staging first, the least critical tiers first, with a way to reverse each one. Over 90% of the effort was migration and tooling work, not installing the new controller.

## Who runs it

Until this change, a small first line rota took every alert and found the owner. That worked at about 50 engineers. In February 2022 they described the replacement: each team is on call for its own systems, alerts go straight to it, platform teams supply the tooling, and trained technical incident managers can be called at any hour for large incidents.

## When it breaks

On 29 July 2019 engineers added six servers to a 21 server Cassandra cluster. A setting they believed would keep the newcomers idle until data had been copied did not. The empty servers took ownership of data at once, so reads came back with transactions missing and balances looked wrong. The scale-up began at 13:10 and the last new node was removed at 15:08. All customers had access to their money again by 23:00.

They had rehearsed, with one server. Six at once behaved differently, because a majority of copies could now be on empty machines. The lesson is narrow and useful: rehearse the change at the size you will make it. See [quorum](/labs/quorum). Monzo also said it would split the one large cluster into several.

## What you can copy

- **Standardise before you split.** One language, one service template, one deploy command, shared logging and metrics.
- **Keep review light and owned.** One reviewer from the owning team. See [change approval](/learn/people/change-approval).
- **Mark service tiers** and be louder for the critical ones.
- **Roll back on a few blunt rules** (error rate, crashes) before attempting anything clever.
- **Route alerts to the owner** once there are enough teams to have owners. See [who holds the pager](/learn/people/who-holds-the-pager).

At five people, a shared template and a deploy command. At fifty, add tiers, default alerts and automatic rollback.

## What you should not

Do not create many services first and standardise later. Monzo's numbers depend on tooling that a dedicated platform group maintains.

Do not copy a 20% error threshold. It is a blunt safety net for a fault that is obvious. Set yours from your normal error rate and your [service level](/learn/observability/choosing-slis).

Do not give every team its own rota when a team is two people. Share one rotation until each can staff its own.
