---
title: "GitHub: one queue into main, and two canaries before everyone"
summary: How GitHub described its deploy process in 2021 and 2024, what broke in 2018 and 2026, and which parts a small team can use this week.
order: 7
verified: 2026-12-31
sources:
  - title: "GitHub: Improving how we deploy GitHub (2021)"
    url: https://blog.github.com/enterprise-software/devops/improving-how-we-deploy-github/
    note: The old flow, the two canary stages, timers, rollback controls
  - title: "GitHub: How GitHub uses merge queue to ship hundreds of changes every day (2024)"
    url: https://blog.github.com/engineering/engineering-principles/how-github-uses-merge-queue-to-ship-hundreds-of-changes-every-day/
    note: From release trains to a merge queue
  - title: "GitHub: October 21 post-incident analysis (2018)"
    url: https://blog.github.com/news-insights/company-news/oct21-post-incident-analysis/
    note: The database split, the choice of integrity over speed
  - title: "GitHub: An update on GitHub availability (April 2026)"
    url: https://blog.github.com/news-insights/company-news/an-update-on-github-availability/
    note: Load growth, priorities, the April merge queue fault
  - title: "GitHub availability report: October 2026"
    url: https://blog.github.com/news-insights/company-news/github-availability-report-october-2026/
    note: Migration progress and the month's incidents
---

GitHub's deploys once ran on people: several chat commands per release, a judgement call at each step, and one small canary that let many faults through to everyone. The fix was not more care. It was fewer decisions.

## What they built

A large Ruby application with many services around it, a merge queue as the single way into the main branch, and a deploy tool that walks a change through fixed stages.

## From commit to production

Before the merge queue, changes to the large repository rode "trains": one pull request carrying up to about 15 others, driven by a volunteer conductor. Trains often derailed, and a developer could wait more than 8 hours and then be removed for a conflict.

The queue, described in March 2024, forms groups of pull requests itself, runs CI on each group as it would look once merged, drops the ones that conflict, and never moves the main branch to a failing commit. That monorepo saw about 2,500 pull requests a month from over 500 engineers, and waiting time to ship fell by 33%. See [merge queues](/learn/safe-delivery/merge-queues).

Deployment, as described in 2021, is one command that drives a sequence: a canary with 2% of traffic, a second with 20%, then all of production, then the merge. Automatic five minute timers separate the stages. A developer can pause, roll back or revert. The second canary was added because 2% surfaced too few problems.

## Who runs it

The developer who owns the change drives it through the pipeline and watches it. Platform teams own the queue and the deploy tool.

## When it breaks

**October 2018.** A 43 second loss of connectivity during network maintenance led the failover tool to promote database primaries on the other coast. Both sides then held writes the other lacked, 954 on one busy cluster. GitHub chose to protect data over speed, and service was degraded for 24 hours and 11 minutes. See the [outage replay](/replays/github-october-2018).

**April 2026.** The tool meant to keep main safe had its own fault. A regression made squash merges in groups of more than one produce wrong commits, silently reverting earlier work, in 658 repositories and 2,092 pull requests.

The same month GitHub wrote that load from agent-driven development was growing faster than planned, that recent incidents were not acceptable, and that its order was availability first, then capacity, then features. It was also moving from its own data centres to Azure. By 9 November 2026, 140 of 151 production services ran in the new region. The October report lists faults worth studying: stale records electing the wrong database router, twice, and a mass retry saturating a network link.

## What you can copy

- **Turn on a merge queue** once two people can merge in the same hour and main still breaks. On GitHub it is a setting.
- **Replace judgement calls with stages and timers.** A script with a canary, a wait and a full rollout beats a checklist in a chat channel.
- **Count escapes.** If faults keep appearing only at full traffic, your canary is too small or too short. See [canary size](/learn/safe-delivery/canary-size).
- **Decide before the outage whether failover may cross regions by itself.** See [failover and split brain](/learn/databases/failover-and-split-brain).
- **Publish your incidents**, at least to your own customers.

## What you should not

Do not copy 2% and 20% as numbers. At low traffic, 2% sees almost nothing and tells you nothing in five minutes.

Do not add a merge queue to a repository with three developers and a two minute test suite. Requiring the branch to be up to date is enough.

Do not treat safety tooling as proven. The queue, the failover tool and the deploy script are production software with their own bugs, and they need tests, alerts and a manual way around them.
