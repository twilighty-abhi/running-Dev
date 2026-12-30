---
title: "Stack Overflow: a handful of fast servers carried it for years, until the move made every assumption visible"
summary: The 2016 architecture and deploy script that became famous, and what changed when the company left its own hardware in 2025.
order: 13
verified: 2026-12-31
sources:
  - title: "Nick Craver: Stack Overflow, the architecture, 2016 edition"
    url: https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/
    note: Server counts, daily traffic, redundancy
  - title: "Nick Craver: Stack Overflow, how we do deployment, 2016 edition"
    url: https://nickcraver.com/blog/2016/05/03/stack-overflow-how-we-do-deployment-2016-edition/
    note: Deploy frequency, the rolling script, database migrations
  - title: "Stack Overflow: Moving the public sites to the cloud, part 1 (August 2025)"
    url: https://stackoverflow.blog/2025/08/28/moving-the-public-stack-overflow-sites-to-the-cloud-part-1/
    note: The deadline, containers and Kubernetes, the difficulties
  - title: "Stack Overflow: The great unracking (December 2025)"
    url: https://stackoverflow.blog/2025/12/24/the-great-unracking-saying-goodbye-to-the-servers-at-our-physical-datacenter/
    note: Removing the New Jersey hardware
---

For years this was the standard answer to "do we need hundreds of servers?": one of the busiest programming sites ran on a small set of well used machines. It was true. It is also no longer how Stack Overflow runs.

## What they built

As of February 2016, a .NET application on hardware the company owned: 11 web servers, two of them for staging and meta sites, four SQL Servers in two clusters, two main Redis servers, and load balancing with HAProxy. A second data centre in Colorado held replicas for disaster recovery.

On 9 February 2016 the load balancers took about 209 million HTTP requests, about 66 million of them page loads. Spread evenly that is around 2,400 requests a second (209 million divided by 86,400). Real traffic has peaks, so plan for a multiple.

Craver wrote that the sites could run on a single web server, and added that he did not say it was a good idea. The spare machines bought safe rolling deploys, headroom and survival of a failure.

## From commit to production

In May 2016 the Q&A site deployed to production 5 to 10 times on a typical day, mostly straight from the main branch. The rollout was a PowerShell script, one server at a time:

1. Tell HAProxy to drain the server and wait for requests to finish.
2. Stop the site, copy the new files, start it.
3. Mark it ready, and let HAProxy send traffic only after several good health checks.

Database migrations were numbered SQL files, written to be safe to run twice, and always applied before the code that needed them. Problems were usually fixed by rolling forward.

## Who runs it

About 15 people pushed to that repository, and pushing started the pipeline. The post describes no separate deployment team.

## When it breaks

In 2025 the deadline came from outside. The New Jersey data centre was closing and the contract ended on 31 July, with no renewal. The public sites went to Google Cloud; Stack Overflow for Teams had already moved to Azure in 2023.

The team's account is candid about what had built up. The application assumed the data centre, including how fast calls would be and what servers were called, and much of that was undocumented. There had been no load testing practice for the public sites, because test hardware never matched production. Managed SQL did not meet their performance needs, so it stayed on virtual machines. The result uses containers, Kubernetes and Terraform.

About 50 servers in New Jersey were unracked on 2 July 2025 and destroyed.

## What you can copy

- **Rolling deploys with drain and health checks** need no orchestrator. A load balancer and a script will do. See [zero downtime rollouts](/learn/kubernetes/zero-downtime-rollouts).
- **Work out your requests per second** before designing anything. See [users are not requests](/learn/judgement/users-are-not-requests).
- **Migrate the schema first, and keep it compatible** with the old code. See [expand and contract](/learn/databases/expand-and-contract).
- **Write down what your application assumes** about where it runs: host names, local disks, latency. That list is your migration plan.
- **Be able to build a copy of production** from code. It is what makes load testing and moving possible.

## What you should not

Do not quote the 2016 figures as proof that you need no cache, no redundancy or no second site. They had all three, and engineers who tuned the code closely.

Do not expect the same numbers from a slower stack. Pages rendered in about 22 milliseconds on average. An application that takes 500 needs many times more machines for the same traffic.

Do not read the cloud move as proof that the old design failed. The building closed. Compare [37signals](/companies/37signals), which went the other way for its own reasons.
