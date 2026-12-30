---
title: "Netflix: the people who write it run it, on a road someone else paves"
summary: Ownership, canary analysis and failure testing at Netflix as described between 2016 and 2019, and why random server killing was only one small part.
order: 3
verified: 2026-12-31
sources:
  - title: "Netflix: Completing the Netflix cloud migration (2016)"
    url: https://about.netflix.com/en/news/completing-the-netflix-cloud-migration
    note: The 2008 database corruption, the seven year migration and the rebuild
  - title: "Greg Burrell: Full Cycle Developers, QCon San Francisco 2018"
    url: https://www.infoq.com/presentations/netflix-devops
    note: Earlier team models, operate what you build, paved road, on-call and burnout
  - title: "Basiri et al: Chaos Engineering, IEEE Software (reprinted by InfoQ, 2017)"
    url: https://www.infoq.com/articles/chaos-engineering
    note: Chaos Monkey, failure injection, monthly region exercises, stream starts as the health signal
  - title: "Basiri et al: A Platform for Automating Chaos Experiments (2016)"
    url: https://arxiv.org/abs/1702.05849
    note: Testing that non-critical services really are non-critical
  - title: "Google and Netflix: Introducing Kayenta (2018)"
    url: https://cloud.google.com/blog/products/gcp/introducing-kayenta-an-open-automated-canary-analysis-tool-from-google-and-netflix
    note: Automated canary analysis against a fresh baseline
  - title: "Netflix Hystrix repository"
    url: https://github.com/Netflix/Hystrix
    note: Maintenance mode
---

Say "Netflix" and people say "Chaos Monkey", the tool that shuts down servers at random. It is the smallest part of the story. The larger parts are who owns production, how a release is judged, and how carefully a failure experiment is run.

## What they built

In August 2008 a database corruption stopped DVD shipping for three days. Netflix then spent seven years moving to the cloud, finishing in early January 2016. They rebuilt instead of copying: one monolith became hundreds of microservices, and ticket queues for releases and hardware became self-service tools.

## From commit to production

Releases ran through Spinnaker, a delivery tool Netflix open sourced. In 2018 Netflix and Google published Kayenta, the canary judge inside it.

The method is worth knowing. Start a few instances of the new version. Start the same number of fresh instances of the current version next to them, as a baseline. Send each a small slice of traffic, compare metric by metric with statistical tests, and score the result from 0 to 100. A pass continues, a fail rolls back, and a marginal score can ask a person. The baseline is fresh on purpose, so that start-up effects do not look like a bug.

## Who runs it

Greg Burrell's 2018 talk about one group at Netflix describes the path. First, developers passed changes to test and operations teams. Then came a hybrid with a dedicated operations group. Both lost context: the people fixing did not know the code, and the people writing did not see production.

The model they moved to is "full cycle developers". The same team designs, ships, operates and supports the service, and takes turns on call. Central teams provide the paved road, a set of supported tools that teams may leave but mostly do not need to. A core team still coordinates wider incidents.

Burrell was plain about the cost. This is not a way to get more work from the same people. Without enough staff and tooling it leads to burnout, and some developers would rather not carry a pager.

## When it breaks

The failure testing, as published in 2016 and 2017, had layers:

| Tool or exercise | What it breaks | What it answers |
|---|---|---|
| Chaos Monkey | Random instances, in working hours | Can we lose a server? |
| Failure injection (FIT) | Calls between services, even for chosen users | Do we degrade sensibly? |
| Chaos Automation Platform | A dependency, for a slice of real traffic | Is this "optional" service really optional? |
| Chaos Kong, monthly | A whole cloud region | Can we move everyone elsewhere? |

The experiments start from a hypothesis about a business signal, stream starts per second, not about CPU. People press play in a predictable daily curve, so a dent in it means something.

One correction if you learned Netflix from older talks: Hystrix, their circuit breaker library, is in maintenance mode, and Netflix points new projects elsewhere.

## What you can copy

- **Name the health signal that is about users.** Orders per minute or logins per minute. Alert on it and judge releases by it.
- **Compare new with fresh old**, even if your comparison is three graphs and a person. See [canary size](/learn/safe-delivery/canary-size).
- **Write down which dependencies are optional, then switch one off** in a test environment and see. This is the cheapest experiment with the best return. See [degrade or fall back](/learn/designing-for-failure/degrade-or-fall-back).
- **Run experiments with a hypothesis and a stop button.** See [chaos with a hypothesis](/learn/observability/chaos-with-a-hypothesis).
- **Pave one road before you give teams freedom.** A template with build, deploy, metrics and alerts already wired.

A team of five can do the first three in a week. A company of fifty engineers can add one person, or a small team, who owns the road.

## What you should not

Do not kill random servers until losing one is already boring. If you run one instance, you know the answer. If you cannot see the effect on users, you learn nothing and you still caused an outage.

Do not adopt hundreds of services because Netflix has them. Each one needs an owner, a dashboard, a pipeline and a place in someone's on-call week.

Do not build statistical canary analysis without the traffic to feed it. With a few requests a second, simple error and latency thresholds are more honest than a score.

Do not hand developers the pager and call it full cycle. The half that makes it work is the paved road and enough people.
