---
title: The first deploy tests your docs better than any review
summary: Get a new engineer to production in their first week, and keep the pages they used true with owners, dates and checks.
level: operate
minutes: 9
verified: 2026-12-31
terms: [onboarding, time to first deploy, docs as code, freshness date, runbook, time to tenth pull request]
models: [make-it-visible, follow-one-request]
check:
  - q: A new engineer gets stuck on step 4 of the setup guide, asks a colleague and carries on. What should happen next?
    options: ["Nothing, it is solved", "The guide is fixed, ideally by the new engineer that day", "The colleague runs a training session", "Step 4 is removed"]
    answer: 1
    why: Every stumble is a free usability test. If it is not written back, the next person repeats it.
  - q: What makes a documentation page most likely to stay correct?
    options: ["It lives in a large wiki", "It has a named owner and sits where the change is reviewed", "It was written carefully at launch", "Anyone can edit it without review"]
    answer: 1
    why: Ownership and review in the same place as the code give someone a reason and a moment to update it.
  - q: Which onboarding measure says most about whether the path works?
    options: ["Days until a laptop is handed over", "Days until the first change is in production", "Hours of training attended", "Pages read"]
    answer: 1
    why: Shipping needs access, tools, tests, review and deploy to all work. Each of the others checks one thing or none.
sources:
  - title: "Software Engineering at Google, chapter 10: Documentation"
    url: https://abseil.io/resources/swe-book/html/ch10.html
    note: Owners, source control, canonical documents and freshness dates
  - title: "DORA: Documentation quality"
    url: https://dora.dev/capabilities/documentation-quality/
    note: The link between documentation quality and organisational performance
  - title: "Spotify Engineering: How Backstage made our developers more effective"
    url: https://engineering.atspotify.com/2021/9/how-backstage-made-our-developers-more-effective-and-how-it-can-help-yours-too
    note: Time to tenth pull request fell from over 60 days to 20
  - title: "Diátaxis"
    url: https://diataxis.fr/
    note: Tutorials, how-to guides, reference and explanation
---
Give a new engineer one small real change and ask them to ship it. Within days you learn which access is missing, which page is wrong and which step only one person knows.

```predict
q: Your setup guide was correct when written a year ago. Nobody has followed it from a clean machine since. What is it now?
options: ["Correct, because nothing important changed", "Probably broken somewhere, and nobody knows where", "Irrelevant, because people ask colleagues"]
answer: 1
why: Versions, names and access move continually. Only running the steps shows which ones broke.
```

## A first week that works

- Day one: accounts exist before arrival, and one command sets up the project.
- Day two: the app runs and its tests pass.
- By Friday: a small change is in production, made by them.

Spotify measured how long a new engineer took to reach a tenth pull request. During heavy hiring it passed 60 days, and Spotify reports that after Backstage it dropped to 20. You need no portal to borrow the idea: pick one date you can read from Git and watch it.

The setup should check itself and say what is wrong:

```bash
#!/usr/bin/env bash
set -uo pipefail
ok=0
need() {
  command -v "$1" >/dev/null || { echo "missing: $1. $2"; ok=1; }
}
need git "Install from your package manager."
need docker "Install Docker Desktop or the engine."
need make "Install your system's build tools."
[ -f .env ] || { echo "missing: .env. Copy .env.example."; ok=1; }
exit "$ok"
```

Run it in CI on a fresh runner too, so a change that breaks setup fails there first.

## Docs that stay true

*Software Engineering at Google* describes moving documents out of a shared wiki, where ownership was weak and copies competed, into source control with owners and review. It also describes freshness dates: a note of who last reviewed a page and when, with a reminder after a few months.

```yaml title="docs/runbook.md front matter"
owner: team-checkout
reviewed: 2026-11-02
```

Then:

- Keep one canonical page per question and delete the rest.
- Put docs beside the code and change both in one pull request.
- Run the commands in the docs in CI where you can.
- Treat a question asked twice in chat as a missing page.

[Diátaxis](https://diataxis.fr/) helps with shape. A tutorial teaches, a how-to guide gets a task done, reference states facts and explanation says why. A page that tries all four serves nobody who is in a hurry.

DORA's research finds documentation quality strongly linked to organisational performance, and that it makes technical practices pay off more.

```size
small: A README that a stranger can follow, checked by the last person who joined.
medium: A setup script, a first-week task list, owners on the runbooks, and each joiner fixing what tripped them.
large: Onboarding time tracked by cohort, docs indexed in one search, stale pages flagged automatically and tutorials owned per discipline.
```

## Where it still bites

A review date can be bumped without reading the page. It prompts attention and cannot force it. Runbooks are proven by [exercises](/learn/recovery/exercises), not by dates.

Some knowledge will not sit still on a page: why a trade-off was made, who to ask about an odd customer. Record decisions when you take them, and accept that people remain part of the system.

## When to ignore this lesson

A prototype that may not exist next month needs a paragraph, not a documentation system. Write the rest when a second person has to run it.
