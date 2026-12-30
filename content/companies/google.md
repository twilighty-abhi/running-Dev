---
title: "Google: one code base, staged releases, and a hard limit on operations work"
summary: How code reaches production at Google as the company has described it, what the June 2025 outage skipped, and what a small team can take.
order: 1
verified: 2026-12-31
sources:
  - title: "Google SRE Book (2016): Release Engineering"
    url: https://sre.google/sre-book/release-engineering/
    note: Hermetic builds, release branches, cherry-picks, staged rollout with Sisyphus
  - title: "Software Engineering at Google (2020), chapter 23: Continuous Integration"
    url: https://abseil.io/resources/swe-book/html/ch23.html
    note: TAP volumes, presubmit and post-submit, build cop, automatic rollback
  - title: "Google SRE Book: Introduction"
    url: https://sre.google/sre-book/introduction/
    note: The 50% cap on operations work, two events a shift, changes as a cause of outages
  - title: "Google SRE Book: The Evolving SRE Engagement Model"
    url: https://sre.google/sre-book/evolving-sre-engagement-model/
    note: Why readiness reviews did not scale and became frameworks
  - title: "Google SRE Book: Being On-Call"
    url: https://sre.google/sre-book/being-on-call/
    note: On-call team sizes and response times
  - title: "Google Cloud incident report, 12 June 2025"
    url: https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW
    note: The outage, its causes and the promised changes
---

Most of what the industry calls SRE comes from two Google books, from 2016 and 2020. They are still the best public account of how one very large company runs software. They are also a description of that time, not a live feed.

## What they built

A very large shared code base, a build system that gives the same result on any machine, a rollout system, and a specialist group, Site Reliability Engineering, that runs some services alongside the people who write them.

Builds are hermetic: they depend on pinned tools and libraries, not on whatever the build machine happens to have. That sounds dull. It is why an old release can be rebuilt with one fix added and nothing else changed.

## From commit to production

The 2020 book describes TAP, the central test system, handling more than 50,000 changes and four billion test cases a day. It cannot run everything before each merge. So teams pick a fast presubmit set, mostly unit tests, and everything else affected runs after the change lands. A change that passes presubmit has more than a 95% chance of passing the rest, and the average wait to submit was about 11 minutes.

The other 5% is handled by a person and a machine. Each team has a build cop whose job is to keep its tests passing, whoever broke them. Where TAP is confident which change did it, it rolls that change back itself.

Releases, as the 2016 book tells it, are cut from the main line onto a release branch. Fixes go to the main line first and are then cherry-picked onto the branch, which is never merged back. A rollout tool called Sisyphus pushes the build out, fast or over several days depending on risk, often one cluster first and then exponentially wider. Some teams ship every build that passes its tests.

## Who runs it

SRE is not an operations team with a new name. The book caps operations work at 50% of an SRE's time, and the overflow goes back to the developers. That cap is the lever: a service that pages too much becomes its authors' problem again.

On-call has limits too. The book asks for at most two events per shift of 8 to 12 hours, and at least eight engineers for a rotation at one site, or six at each of two sites.

Not every service gets SRE. Those that did went through a production readiness review, which took two or three SREs two or three quarters. It did not scale once services multiplied. Google's answer was to build the checklist into shared frameworks for Java, C++ and Go, so that logging, metrics and load handling arrive by default. Read that twice: the review turned into a platform.

## When it breaks

The same book says roughly 70% of outages come from changes to a live system. On 12 June 2025 Google Cloud gave an example.

A change added on 29 May put new quota checks into Service Control, the component that authorises API requests. It had no proper error handling and no feature flag, and its failing path never ran during rollout because no policy exercised it. Then a policy with blank fields was written, replicated worldwide within seconds, and the binaries crash-looped everywhere. A kill switch was rolled out within 40 minutes. In large regions, the restarting tasks then overloaded the database they depend on, because they did not back off with random delays.

Google committed to flags on every change to critical binaries, incremental rollout of replicated data, failing open, and backoff audits. Its own books had already recommended most of this. Knowing a practice and having it on every code path are different things. The [outage replay](/replays/google-cloud-june-2025) walks through it.

## What you can copy

- **Split tests by speed.** Fast and reliable before merge, everything else after, with one named person who keeps the main line green this week.
- **Branch, cherry-pick, never merge back** if you support released versions.
- **Cap toil.** Count the hours spent on tickets and pages. When they pass half, stop taking features from the team that causes them. See [SRE as designed](/learn/people/sre-as-designed).
- **Set an [error budget](/learn/observability/error-budgets)** and agree in advance what happens when it is spent.
- **Turn each review item into a default.** A service template that already exports metrics beats a checklist that asks for them. See [golden paths](/learn/platforms/golden-paths).

For five people that is the whole list, minus the SRE title. For fifty, add a written on-call limit and one owner for the service template.

## What you should not

Do not create a separate SRE group for a handful of services. The model depends on being able to hand work back, and on enough people to staff a humane rotation. Below that, the developers [hold the pager](/learn/people/who-holds-the-pager).

Do not adopt a single giant repository because Google has one. The repository works with TAP, affected-test selection and automatic rollback behind it. Without them you get slow builds and a main line that is often red.

Do not copy quarter-long readiness reviews either. Google stopped relying on them for the same reason you would.
