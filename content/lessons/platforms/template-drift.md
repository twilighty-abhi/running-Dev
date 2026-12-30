---
title: Every file a template copies is a file you will have to change again
summary: Keep many repositories in step by referencing what you can, updating the rest by pull request, and measuring what is left behind.
level: design
minutes: 9
verified: 2026-12-31
applies: Copier 9, Renovate
terms: [template drift, scaffolding, Copier, Renovate, fleet-wide change, codemod]
models: [blast-radius, find-the-constraint]
check:
  - q: A template copies a 90-line pipeline into each new service. There are 60 services. The pipeline has a bug. What is the cheapest fix for the next time?
    options: ["A stricter review of the template", "Move the logic to a shared workflow that services call", "Ask teams to copy the new file", "Freeze the template"]
    answer: 1
    why: Fixing the template changes only future services. A referenced workflow can be changed for all of them in one place.
  - q: An automated template update opens a pull request that merges cleanly in Git but leaves conflict markers inside a file. What protects you?
    options: ["Copier never leaves markers", "A CI check that fails on conflict markers", "The reviewer will always notice", "Markers are ignored by compilers"]
    answer: 1
    why: Copier writes inline conflict markers by default when it cannot apply a change. Its documentation tells you to check for them before committing.
  - q: Which number tells you whether drift is getting worse?
    options: ["How many services were created this month", "The share of services on a current template and pipeline version", "The number of lines in the template", "How often the template is edited"]
    answer: 1
    why: Drift is the gap between what you publish and what runs. Count that gap per version.
sources:
  - title: "Copier: Updating a project"
    url: https://copier.readthedocs.io/en/stable/updating/
    note: The answers file, copier update, inline conflicts and checking for them
  - title: "Renovate: Shareable config presets"
    url: https://docs.renovatebot.com/config-presets/
    note: One shared update policy extended by many repositories
  - title: "Spotify Engineering: Tech migrations, the Spotify way"
    url: https://engineering.atspotify.com/2020/6/tech-migrations-the-spotify-way
    note: Automated pull requests for changes across many teams
---
A scaffolder runs once. It writes forty files into a new repository and never thinks about them again. From that moment the team owns forty forks of your decisions, and your next improvement reaches none of them.

```predict
q: You fix a security problem in your service template. How many of the 60 services already created from it are now fixed?
options: ["All of them", "Those deployed since the fix", "None of them"]
answer: 2
why: A template changes what is created next. Existing repositories keep the files they were given.
```

## The arithmetic

Sixty services, five copied files each: 300 files that look shared and are not. One change that touches the pipeline means 60 pull requests. At 30 minutes each to prepare, review and merge, that is 30 hours, and you will have such a change several times a year. Past a few of them, teams stop merging and the versions spread.

## Four defences, strongest first

**Reference it.** Put logic in things fetched by version: [reusable pipelines](/learn/platforms/thinnest-viable-platform), base images, libraries, [infrastructure modules](/learn/infrastructure/modules-worth-having). The repository holds what it wants, and the shared thing holds how.

**Raise versions by bot.** Referencing only helps if callers move. Renovate can share one policy across repositories:

```json title="renovate.json"
{
  "extends": ["github>tiffin/renovate-config"]
}
```

**Update the copied files by pull request.** [Copier](https://copier.readthedocs.io/en/stable/updating/) records the template version and the answers in `.copier-answers.yml`, so it can later replay your changes onto the project:

```bash
git switch -c template-update
copier update --defaults
git diff --check HEAD
```

The last command reports leftover conflict markers, and fails if there are any. Copier writes markers into files when it cannot apply a change cleanly, so run that check in CI as well. Never edit the answers file by hand.

**Detect the rest.** Some repositories will have edited too much to update. List them:

```bash
#!/usr/bin/env bash
set -euo pipefail
for repo in ./repos/*/; do
  file="$repo.copier-answers.yml"
  if [ -f "$file" ]; then
    version=$(sed -n 's/^_commit: //p' "$file")
  else
    version="not-from-template"
  fi
  printf '%s\t%s\n' "$(basename "$repo")" "$version"
done | sort -k2
```

The output is your drift report: which service is on which version. Track the share on the current or previous one.

## When the change is in their code

Renaming a library call or moving off an old API cannot be done by a template. That needs a codemod, a script that edits source code, run across every repository with one pull request each. Spotify describes automating migrations where it can without teams noticing, and sending automated pull requests where it cannot.

The condition is tests you trust. An automated change that nobody can verify just moves the work to review.

```size
small: Nothing to do. With three services, edit all three.
medium: Move the pipeline and base image to references, add Renovate with a shared preset, and check versions once a quarter.
large: Template updates and codemods as routine pull requests, a version report per repository, and an owner for chasing the tail. Roll changes in waves, because a bad one now reaches everything.
```

## Where it still bites

Referencing moves the risk. A copy that is stale hurts one service. A shared reference that is wrong hurts all of them at once. Release it like any [change that reaches everyone](/learn/safe-delivery/config-is-a-deploy).

Bots create noise. Fifty update pull requests a week that nobody reads are worse than none. Group them, merge the safe ones automatically when tests pass, and keep the rest few.

## When to ignore this lesson

Some copies are meant to diverge. A starter that shows a team one way to begin, with no promise of support, can be copied and forgotten. Say which kind yours is. The trouble comes when people believe a copy is still maintained.
