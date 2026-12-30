---
title: "Spotify: copy the golden path, not the squads"
summary: Why the famous "Spotify model" was a snapshot and not a recipe, and what Spotify has published since about paved roads and changing thousands of repositories at once.
order: 10
verified: 2026-12-31
sources:
  - title: "Henrik Kniberg and Anders Ivarsson: Scaling Agile @ Spotify (October 2012)"
    url: https://blog.crisp.se/wp-content/uploads/2012/11/SpotifyScaling.pdf
    note: The squads and tribes paper and its own disclaimer
  - title: "Jeremiah Lee: Failed squad goals"
    url: https://www.jeremiahlee.com/posts/failed-squad-goals/
    note: A former employee's account of the gap between the paper and practice
  - title: "Spotify: How we use golden paths (2020)"
    url: https://engineering.atspotify.com/2020/8/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem
    note: Golden paths and why they were written
  - title: "Spotify: Shifting to a fleet-first mindset (2023)"
    url: https://engineering.atspotify.com/2023/04/spotifys-shift-to-a-fleet-first-mindset-part-1
    note: Fleet Management, the Java and Log4j rollouts
  - title: "Spotify: Coding is no longer the constraint (2026)"
    url: https://engineering.atspotify.com/2026/6/code-with-claude-coding-is-no-longer-the-constraint
    note: Automated maintenance pull requests and coding agents
---

Many companies renamed their teams to squads and their departments to tribes because of a 14 page paper from 2012. The paper says on its first page that it is a snapshot, "a journey in progress, not a journey completed", and that by the time you read it things have changed.

## What they built

The paper described small autonomous squads, grouped into tribes, with chapters and guilds cutting across them. Jeremiah Lee, a product manager who joined in 2017, later wrote that this was partly aspiration and never fully in place: split management lines, costly coordination between very independent teams, and collaboration skills that were assumed rather than taught. That is one person's account, though it quotes colleagues, including a coach who said that even while writing it they were not doing it.

The things worth studying came from a different problem: too many ways to do everything.

## From commit to production

By 2020 Spotify described the earlier state as rumour-driven development: you found out how to build something by asking around. The answer was the golden path, an "opinionated and supported" route for building one kind of thing, written as a tutorial. There were seven, including backend service, website and data pipeline. See [golden paths](/learn/platforms/golden-paths).

Backstage, the developer portal Spotify open sourced, became the place where such tools meet. A portal is the last step, though, not the first.

## Who runs it

Teams own their components. The 2023 change was in who does the upkeep. Components had grown much faster than engineers, across thousands of repositories, and each upgrade was a request sent to hundreds of teams.

Fleet Management turns that round. The team that wants the change writes it as code, and a system opens the pull requests, runs the checks and merges what passes. A Java runtime upgrade had taken eight months. With the new system, about 80% of backend services had the Log4j security fix within 9 hours, and the rest took days.

By June 2026 Spotify reported more than 2.5 million automated maintenance pull requests merged, most with no person involved, and a coding agent for changes too irregular for a script.

## When it breaks

Automation moves the bottleneck. Spotify reported pull request frequency up 76% and review as a new constraint. A change that passes CI and is still wrong, repeated across a thousand services, is the failure to design against. That needs tests you trust, staged rollout and a way to stop the whole campaign. See [migrations](/learn/platforms/migrations).

## What you can copy

- **Write one golden path as a README** plus a template repository: how to create a service, deploy it, watch it. A week's work, and it beats a portal.
- **Keep a list of services and owners.** A file in a repository is enough.
- **Make the platform team do the migration** instead of filing tickets on others. See [platform as a product](/learn/platforms/platform-as-a-product).
- **Automate dependency updates** with a bot and merge the safe ones when tests pass. That is fleet management at your size.

## What you should not

Do not reorganise into squads and tribes. New names do not create clear ownership or good managers, and the source company warned that it had not finished.

Do not install Backstage without someone whose job is to run it and keep its data true. A stale catalogue is worse than a short list.

Do not measure the platform by pull requests merged. Measure how long a needed change, such as a security fix, takes to reach everything.

Do not auto-merge across many services until a single bad merge would be caught before it reaches everyone.
