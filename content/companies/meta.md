---
title: "Meta: ship from main, hide features behind a switch, practise losing a data centre"
summary: How Meta moved off scheduled pushes, what its pipelines automate, and what the October 2021 outage did to a company that rehearsed failure.
order: 4
verified: 2026-12-31
sources:
  - title: "Meta Engineering: Rapid release at massive scale (2017)"
    url: https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/
    note: From three pushes a day to push from main, the tiers, Gatekeeper
  - title: "Tang et al: Holistic Configuration Management at Facebook (SOSP 2015)"
    url: https://research.facebook.com/publications/holistic-configuration-management-at-facebook/
    note: Thousands of configuration changes a day
  - title: "Grubic et al: Conveyor, continuous software deployment at Meta (OSDI 2023)"
    url: https://usenix.org/conference/osdi23/presentation/grubic
    note: Pipeline count and how many deploy without manual steps
  - title: "Veeraraghavan et al: Maelstrom (OSDI 2018)"
    url: https://www.usenix.org/conference/osdi18/presentation/veeraraghavan
    note: Draining whole data centres and testing that regularly
  - title: "Meta Engineering: More details about the October 4 outage (2021)"
    url: https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/
    note: Cause of the outage, why recovery was slow, the storm drills
---

The usual answer to "releases are getting too big" is more process. Facebook's answer, in 2016, was to remove the release branch and push smaller batches far more often.

## What they built

A main line that can ship at any time, a switch system that separates shipping code from turning features on, one deployment tool for most services, and drills that move traffic away from whole data centres.

## From commit to production

For years the web front end shipped three times a day from a release branch, with 500 to 700 cherry-picks a day. By 2016 more than 1,000 changes a day landed on the main line and a weekly push could hold 10,000. Between April 2016 and April 2017 they moved web servers to "push from main".

As described in 2017, every few hours a batch of tens to hundreds of changes went to employees, then to 2% of production, then to everyone, with alerts that block the push and an emergency stop button. New features mostly stayed behind Gatekeeper. A problem in a feature meant switching it off, not rolling the binary back.

Note the order in which they got there: half of employees first, then 0.1%, 1% and 10% of web traffic, over a year. The new release process was itself rolled out in stages.

Configuration moves faster still. A 2015 paper reports thousands of live configuration changes a day, controlling rollouts, experiments, load balancing and ranking models. It treats them as something that needs its own tooling.

By 2023 the deployment tool, Conveyor, ran more than 30,000 pipelines. Of those for services in containers, 97% deployed with no manual step: 55% continuously, and 42% on a fixed schedule, mostly daily or weekly. Scheduled is not a failure. Nearly half of a very automated estate chooses it.

## Who runs it

The 2017 account shows developers owning their changes through automated tiers, with release engineering owning the machinery. Meta also has a role called production engineer. We have not checked a primary description of it for this page, so we say nothing more.

For disasters, a system called Maelstrom drains a failing data centre by moving traffic in dependency order. Its 2018 paper describes regular tests that drain real production traffic, and more than four years of use.

## When it breaks

On 4 October 2021 a command meant to measure spare capacity on the backbone, the network between data centres, disconnected all of it. A tool that should have blocked the command had a bug. The DNS servers, seeing they could not reach the data centres, withdrew their own network routes, as designed. The company vanished from the internet.

The fix was slow for a reason worth remembering. Remote access went over the broken network, many internal tools depended on the broken DNS, and people had to go into buildings that are deliberately hard to enter. The drills helped bring services back without a surge. They had not prepared for losing the whole backbone at once. Work through it in the [outage replay](/replays/meta-october-2021).

## What you can copy

- **Separate deploy from release.** A flag table and one if statement is enough to start. See [deploy is not release](/learn/safe-delivery/deploy-is-not-release).
- **Make your own staff the first cohort**, if they use the product.
- **Ship more often to make each release smaller.** See [small changes](/learn/safe-delivery/small-changes).
- **Stage configuration and flag changes too.**
- **Keep one way in that does not depend on the thing you are fixing**: DNS, network, login. Test it.

At five people: flags and a rollback command. At fifty: an internal first stage, then a small share of traffic, then all, with an automatic stop.

## What you should not

Do not remove the safety of a release branch before you have the replacement. Push from main at Meta rested on automated tests, staged tiers, alerts and switches. Without those it is just deploying untested code more often. If customers install your software, you still need [versions and branches](/learn/safe-delivery/build-once).

Do not build data centre drain automation for two availability zones. Write the steps, then practise them by hand once a quarter.

Do not let flags pile up. Every flag is a second path through the code that somebody has to delete.
