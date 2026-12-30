---
title: "Uber: a platform that hides the cluster, and order imposed on thousands of services"
summary: How Uber grouped its services into domains, automated deployment above Kubernetes, and stages risky monorepo changes by service tier.
order: 11
verified: 2026-12-31
sources:
  - title: "Uber: Domain-oriented microservice architecture (2020)"
    url: https://www.uber.com/blog/microservice-architecture/
    note: Domains, layers, gateways and reported results
  - title: "Uber: Up, portable microservices ready for the cloud (2023)"
    url: https://www.uber.com/blog/up-portable-microservices-ready-for-the-cloud/
    note: The deployment platform, portability and automatic revert
  - title: "Uber: Continuous deployment for large monorepos (2024)"
    url: https://www.uber.com/us/en/blog/continuous-deployment/
    note: Adoption of automatic deployment and its gates
  - title: "Uber: Controlling the rollout of large-scale monorepo changes (2025)"
    url: https://www.uber.com/us/en/blog/controlling-the-rollout-of-large-scale-monorepo-changes/
    note: One commit that reaches many services, staged by tier
  - title: "Uber: Migrating the compute platform to Kubernetes (2025)"
    url: https://www.uber.com/blog/migrating-ubers-compute-platform-to-kubernetes-a-technical-journey
    note: Leaving Mesos without work for service owners
---

Uber is often cited as proof that microservices work at scale. Its own posts read more like a long, competent effort to pay for having so many of them.

## What they built

Thousands of services in a few large repositories, and a platform called Up between engineers and the machines.

In 2020 Uber described about 2,200 critical services and grouped them into 70 domains, each with a gateway as its single entrance, arranged in layers where each depends only on those below. The services were not merged. A boundary was added around them. Uber reported that platform support costs often fell by an order of magnitude.

## From commit to production

In 2023 Up covered 4,500 stateless services, deployed more than 100,000 times by 4,000 engineers and by automation. Changes go out in small increments with health monitoring and are reverted quickly when it fails.

In 2022 only 7% of services deployed automatically. A 2024 post reports almost 70% within a year of the new system, with gates such as time spent in the earlier stage, an allowed deployment window and no firing alerts. Incidents per 1,000 code changes fell by more than half over the same period, and the authors say they cannot claim one caused the other.

## Who runs it

Service teams own their services. The platform team owns how they run. Up is what makes the split real: owners say what they need, and the platform chooses the zone and cluster. It moves services between zones so that nothing quietly comes to depend on one place.

The test came when Mesos, the old scheduler, was deprecated. Uber moved shared stateless services to Kubernetes, more than 50 clusters, and finished in July 2024. Service owners did not have to do anything. See [how much to hide](/learn/platforms/how-much-to-hide).

## When it breaks

A monorepo lets one commit change a library used everywhere. Uber's 2025 analysis of 500,000 commits in its Go repository found 1.4% touched more than 100 services and 0.3% touched more than 1,000. With automatic deployment, a bad one of those can reach a great deal before any single team's checks add up to a picture.

The answer treats such a commit as one rollout across services. Cohorts go by service tier, least critical first, and the next waits until enough of the previous one succeeded. Too many failures flag the commit and block it. It costs time. Their own simulation of an early design predicted that some important services would wait about 40 hours, so they tuned it, aiming for no more than a day.

## What you can copy

- **Tier your services**, even if there are three tiers of two. Deploy risky shared changes to the least important first.
- **Make the platform interface say what, not where.** If application repositories name a cluster or a zone, moving is a project for everyone.
- **Group services by domain with one owner each** before the count gets past what people can hold in their heads.
- **Automate deployment gates**: soak time, window, no active alerts. See [waves and bake time](/learn/safe-delivery/waves-and-bake-time).

At fifty engineers, a shared deploy workflow that every service uses gives you most of this. At five, one service and one script.

## What you should not

Do not create services to mirror an org chart you do not have yet. Uber needed domains because the count had outrun understanding. See [monolith or services](/learn/judgement/monolith-or-services).

Do not build your own deployment platform while a managed one or a well kept pipeline covers you. Up exists for thousands of services across many clusters and more than one cloud.

Do not turn on automatic production deployment first. Get rollback and alerts working, then remove the manual step.
