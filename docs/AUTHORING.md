# Writing for Running Dev

How to add a lesson, story, decision, real outage, blueprint, cheatsheet or glossary term. `npm run check` enforces
most of this. `content/course.yaml` lists every planned lesson and what it must teach.

## The reader

An engineer who already ships software and knows Git, containers and basic CI. They are short of time and allergic to
hype. They want to know what to do on Monday, at their size.

## The voice

Write as an operator with twenty years of production behind them would talk to a colleague they respect.

- **Open with the decision or the surprise,** not a definition. "A 1% canary tells a small app nothing", not "What is
  a canary?". The title is a claim the lesson defends.
- **Say what to do at each size,** and say plainly when to skip it.
- **Show the arithmetic** behind a number. Say when a number is a rule of thumb.
- **Say where it still bites, and when to ignore the lesson.** Limits are what separate experience from documentation.
- **Name the trade-off,** and say where good engineers disagree.
- **Short sentences. Plain words.** Explain a term the first time. One idea per paragraph, usually two to four sentences.
- **Never invent experience.** No "when I was on call", no anonymous companies ("a team I know"), no made-up quotes.
  Made-up examples belong to Tiffin, our fictional lunch delivery app, or start with "Suppose".
- **No filler.** No introductions that announce the lesson, no closing summary that repeats it, no exclamation marks,
  no emoji, no long dashes. Avoid: leverage, robust, seamless, crucial, delve, landscape, "not just X but Y".

## Facts

Nothing unverified ships.

- Open the source and read the passage before you write a fact, number, date, version, default or quote. A search
  result or an older note is not a source.
- Prefer primary sources: official documentation, the company's own report, the paper, the release notes.
- If you cannot confirm it, leave it out or say in the text that it is uncertain.
- List each source you used in `sources`, with a `note` saying what it supports. At least two per lesson.
- Set `verified` to the day you checked, and `applies` to the versions, when the lesson depends on them.
- Retell in your own words. Quote only short passages, marked as quotes and attributed.
- Security lessons explain how attacks work well enough to defend. They do not give working exploits.

## Lessons

`content/lessons/<part>/<slug>.md`. Model: [canary-size.md](../content/lessons/safe-delivery/canary-size.md).
Aim for 600 to 1,100 words.

```markdown
---
title: A 1% canary tells a small app nothing
summary: One sentence that says what the reader will be able to decide or do.
level: design            # recap, operate, diagnose, design, expert (kind of judgement, not difficulty)
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38 # optional
terms: [canary, baseline] # extra search words
models: [numbers-before-opinions] # ids from content/models.yaml, optional
check:                   # 2 to 4 questions; they come back in spaced review, so each must stand alone
  - q: A situation, then a question.
    options: ["Three to five", "plausible", "answers of similar length"]
    answer: 1            # counted from 0; vary the position
    why: Why this one, and why the tempting wrong one fails.
sources:
  - title: "Google SRE Workbook: Canarying Releases"
    url: https://sre.google/workbook/canarying-releases/
    note: What it supports
---
```

Quote YAML strings that contain a colon followed by a space, or a comma inside `{ }` or `[ ]`, or that start with a special character. Quote numbers and
yes/no in `options`.

Every lesson needs:

1. An opening of one to three short paragraphs that makes the claim.
2. One `predict` block near the top, before the text that gives the answer.
3. The substance, with `##` headings that say something ("The arithmetic", not "Overview").
4. One `size` block: what to do at about 100, 10,000 and 1,000,000 daily users.
5. A section on where it still bites, and one on when to ignore the lesson. Word the headings to suit.

Blocks are fenced like code:

````markdown
```predict
q: The question.
options: ["One", "Two", "Three"]
answer: 2
why: The reasoning.
```

```size
small: What to do with about 100 users.
medium: With about 10,000.
large: With a million or more.
```

```scene
caption: One sentence that says what the picture shows.
nodes:
  app: { k: server, at: [2, 4], n: App }
  db: { k: db, at: [6, 4], n: Database, s: hot }
links: [[app, db]]
```

```note
A short aside worth stopping for. Use at most one.
```

```yaml kubernetes title="deployment.yaml"
apiVersion: apps/v1
```
````

Use a `scene` only when the picture explains something the words cannot. Code must be real and complete enough to run.
Tag complete files so that CI can check them: `yaml kubernetes`, `yaml github-actions`, `yaml prometheus-rules`,
`dockerfile`, `bash`. Leave the tag off for fragments. Keep code under about 30 lines.

Link to other lessons with `/learn/<part>/<slug>`, and to labs with `/labs/<id>`. Linking to a planned lesson is fine.

## Scenes

Objects stand on a board of columns 0 to 14 and rows 0 to 17. A column is 60 pixels, a row 30.

- Kinds (`k`): people, person, phone, server, vm, pod, node, lb, cdn, gate, db, cache, queue, bucket, box, monitor, repo,
  pipeline, registry, dns, key, switch, gpu, model, control, disk, flag, bill, text, and area (a floor region; `at` is
  its centre and `size: [columns, rows]`).
- Keep objects at least 2 columns apart, or about 5 rows. Most scenes need 3 to 7 objects.
- Roads look best when the rows between two objects are at most the columns between them.
- `n` is the name (22 characters at most), `sub` a second line (24), `tag` replaces `sub` with a status in words.
- States (`s`): ok, hot, down, slow, off, ghost. Each adds a word, so colour is never the only signal.
- Links are `[from, to, kind]`: flow (default), bad, cut, idle, dash, back.

## Stories

`content/stories/<slug>.yaml`. Model: [one-deploy.yaml](../content/stories/one-deploy.yaml). One process or failure in 6
to 14 steps. `set` changes objects from the step before; `id: null` removes one. `links` replaces all links. Keep an
object's id the same so that it moves instead of jumping. Include one or two `ask` questions. `note` says what is
simplified. Text is 2 short paragraphs a step.

## Decisions

`content/incidents/<slug>.yaml`. Model: [rollback-or-forward.yaml](../content/incidents/rollback-or-forward.yaml). A
situation with the clues needed to decide, 3 to 5 options that a sensible person would choose, exactly one `best`.
`verdict: ok` means it works at a price. Wrong options need a reason they are tempting.

## Real outages

`content/replays/<slug>.yaml`. Only from the organisation's own report or an official inquiry, plus careful secondary
sources where that is all there is. Every step cites its source by number. Include 1 to 3 `decide` points where the reader
chooses before learning what happened. Put doubts in `unsure`. Describe systems and decisions, never people to blame.

```yaml
title: The short claim
org: Company
date: 12 June 2025
summary: One sentence.
part: safe-delivery
minutes: 8
level: diagnose
verified: 2026-12-31
impact: [{ n: 7 h, what: until full recovery }, { n: "50+", what: services affected }]
steps:
  - t: "10:45"
    title: What happened, in a few words
    text: Two to four sentences.
    sources: [1]
    decide:
      ask: What would you do now?
      options:
        - { text: An option, why: What it would have led to. }
        - { text: The right one, right: true, why: Why. }
trigger: What set it off.
causes: ["Why it was that bad", "One per line"]
changed: What the organisation says it changed.
lesson: What it teaches everyone else.
atYourSize: { small: "...", medium: "...", large: "..." }
unsure: What the sources leave open.
sources: [{ title: "Official report", url: "https://..." }]
```

## Cheatsheets and glossary

`content/cheatsheets/<part>.yaml`: 6 to 10 sections, each with `numbers`, `table` (`head` and `cells`) or `items`. It should
fit on two printed pages. `content/glossary/<part>.yaml`: a list of `term` and `def`. One or two plain sentences. Define
each term once across the whole course; the checker finds duplicates.

## Before you open a pull request

```
npm run check          # content rules; must end with 0 errors
npm run check:config   # runs tagged code through kubeconform, actionlint, promtool and hadolint
npm run build
npm run smoke -- /learn/<part>/<slug>   # opens it in Chrome at two widths
```

Then read it aloud. If you would not say it to a colleague, rewrite it.
