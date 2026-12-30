---
title: Slow feedback makes big changes, so time the wait before buying anything
summary: Find the slowest loop between typing and learning, then fix it in the editor, the environment, CI or review.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [inner loop, outer loop, dev container, cloud development environment, review latency, build time]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: CI takes 9 minutes. A pull request typically waits 20 hours for its first review. Where is the slow loop?
    options: ["CI, because it runs on every commit", "Review, by a wide margin", "Both equally", "The editor"]
    answer: 1
    why: 20 hours is more than a hundred times the pipeline. Faster runners would not be noticed.
  - q: Review times have a median of 3 hours, and developers still complain. What should you look at?
    options: ["The mean", "The slowest quarter of reviews", "The number of reviews", "The fastest reviews"]
    answer: 1
    why: The median hides the changes that wait a day or more, and those are the ones people remember. Meta targeted the 75th percentile for this reason.
  - q: Your cloud development environment vendor announces that it is closing. What limits the damage?
    options: ["A longer contract", "An environment defined in files that other tools can read", "A faster machine size", "More snapshots inside the vendor"]
    answer: 1
    why: A portable definition can be run elsewhere or locally. State kept only in the vendor goes with it.
sources:
  - title: "DORA: Continuous integration"
    url: https://dora.dev/capabilities/continuous-integration/
    note: Feedback in a few minutes, with about ten as an upper limit
  - title: "Google engineering practices: Speed of code reviews"
    url: https://google.github.io/eng-practices/review/reviewer/speed.html
    note: One business day is the longest acceptable time to respond
  - title: "Meta Engineering: Improving code review time"
    url: https://engineering.fb.com/2022/11/16/culture/meta-code-review-time-improving/
    note: Median against 75th percentile, and the effect of nudges
  - title: "Development Containers: Overview"
    url: https://containers.dev/overview
    note: The devcontainer.json format
  - title: "Ona: Ona Cloud is shutting down"
    url: https://ona.com/stories/ona-core-shutdown
    note: Announced 13 October 2026 for 31 October 2026
  - title: "Coder documentation"
    url: https://coder.com/docs
    note: Self-hosted cloud development environments
---
A developer works in loops. Change, wait, learn. The **inner loop** is on their own machine or workspace: edit, run, see. The **outer loop** runs from commit to production and back.

When a loop is slow, people do the rational thing and put more into each turn. Changes get bigger, reviews get slower, and failures get harder to find.

```predict
q: A developer waits for CI 6 times a day, 8 minutes longer than needed each time, and half of that wait is lost. There are 40 developers. What does a year of 220 days cost in hours?
options: ["About 350 hours", "About 3,500 hours", "About 35,000 hours"]
answer: 1
why: 40 x 6 x 8 x 0.5 x 220 is 211,200 minutes, or 3,520 hours.
```

## Time each loop

Before choosing a tool, write down four numbers, measured on a normal day:

| Loop | Aim, as a rule of thumb |
| --- | --- |
| Save to seeing the effect | Seconds |
| Run the tests for this change | Under a minute |
| Push to a CI verdict | About 10 minutes at most |
| Pull request to first review | Within a working day |

The CI figure follows DORA's guidance of a few minutes with ten as an upper limit. For review, Google's published practice is that one business day is the longest you should take to respond. The first two are judgement.

## The inner loop

Start with the runtime installed natively and dependencies in Compose. It is fast, cheap and works on a train. Pin tool versions in a file, or use a [development container](https://containers.dev/overview), which describes the environment in `devcontainer.json`:

```json title=".devcontainer/devcontainer.json"
{
  "name": "orders",
  "image": "mcr.microsoft.com/devcontainers/base:ubuntu",
  "postCreateCommand": "./scripts/setup.sh",
  "forwardPorts": [8080]
}
```

Remote environments, such as GitHub Codespaces or self-hosted Coder, earn their cost when builds outgrow laptops, setup takes days, or source code must stay off personal machines. They add latency, a bill and one more thing that stops everyone when it fails.

Keep the definition portable whichever you choose. In October 2026 Ona, formerly Gitpod, gave users of its cloud 18 days between announcing and closing it.

Match production where bugs come from: database engine and major version, queue behaviour, TLS and login paths. Do not try to match its size.

## The outer loop

For CI, find the longest chain of dependent jobs and shorten that, as in [the pipeline as a graph](/learn/safe-delivery/pipeline-as-a-graph). Fix [flaky tests](/learn/safe-delivery/flaky-tests) early: once red might mean nothing, people re-run instead of reading.

For review, look past the median. Meta found a median of a few hours and a slowest quarter up to a day longer, and that slow tail tracked with dissatisfaction. Nudging reviewers about stale changes cut average time in review by 7 percent and the share waiting over three days by 12 percent. [Smaller changes](/learn/safe-delivery/small-changes) help more than any reminder.

Then close the loop after merge. Tell the author when the change is live and show errors and latency since.

```size
small: One command to run, one to test, a pipeline under ten minutes and review the same day. No remote environments.
medium: Measure the four numbers monthly, cache the build, set a review habit, and pin the toolchain in a file.
large: Track percentiles per repository, fund a team for build and test speed, and offer remote environments where the measurements justify them.
```

## Where it still bites

Averages lie by repository. One huge one can suffer while the company figure looks healthy.

A faster pipeline that checks less only moves the discovery to production.

## When to ignore this lesson

If people are not waiting, leave it. A library built twice a week does not need a faster build. Spend the effort on the loop somebody sits in all day.
