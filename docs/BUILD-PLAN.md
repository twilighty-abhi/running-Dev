# Build plan (archive)

The plan as approved on 31 December 2026, when the working title was DevOps in Depth. The research it mentions is
private. [ROADMAP.md](ROADMAP.md) and [DECISIONS.md](../DECISIONS.md) are current; where they differ, they win. Research is in `research/`; start with
`research/SYNTHESIS.md`.

## Goal

An interactive course on advanced DevOps, for engineers who already ship software. It teaches how to decide,
predict and recover: the reasoning of the best engineering organisations, the outages that taught it, and how to
size a system for the users it really has. It covers delivery, Kubernetes, data, networks, security, cost,
platforms, MLOps and model serving, with a home lab module so learners can practise at any budget.

It reuses the learning model of Design with Machines Lab (the Go course): lessons with "How to think about it"
guides, step-through stories, simulation labs, practice incidents, drills, blueprints, cheatsheets, a thinking
toolkit, glossary, search and spaced review.

## Decisions I need from you

Each has my recommendation. Phase 0 starts once these are settled.

| # | Decision | Recommendation |
|---|---|---|
| 1 | Repo | **Settled:** github.com/twilighty-abhi/running-Dev, public, MIT. Reuse the engine and page logic from the Go course, with a new look |
| 2 | Name and look | Look: the direction in `design/prototype.html`, described below. Name: "DevOps in Depth" is still a working title; the repo is called running-Dev, so confirm which one is the public name. No mascot |
| 3 | Structure | One fictional product that grows from 100 users to 10 million+, with every item also tagged by layer and scale stage |
| 4 | First release content | Part 1 (judgement and right-sizing) and Part 3 (safe delivery), plus home lab tier 0, as described in Phase 1 |
| 5 | Order after that | Kubernetes and the home lab next, then MLOps, model serving and data, since those are your priorities |
| 6 | Real clusters | Simulations first. The optional local companion for kind or k3d comes in Phase 6, not before |
| 7 | Hosting | Public static site on GitHub Pages, no accounts, progress kept in the browser, as in the Go course |
| 8 | Which models write content | Sonnet for research and fact-checking. A stronger model for writing lessons and stories. Your call on cost |
| 9 | Full size | About 400 to 450 lessons at 1.0, grown part by part. Say if you want a smaller course |

## Principles

1. **Right-sizing runs through everything.** Every part says what to build at each scale stage, what is overkill,
   and what must be right from day one. Lessons on heavy tools carry a "do you need this yet?" box.
2. **Nothing unverified ships.** The research files are a map. Each fact, number, date and quote is re-checked
   against a primary source when the lesson is written, and the source is stored with the item.
3. **Everything dates itself.** Each item records the date it was verified and the versions it applies to. CI
   flags items that are getting old.
4. **Config is validated by real tools.** YAML, HCL, alert rules, workflows and Dockerfiles in lessons are checked
   in CI (for example kubeconform, actionlint, promtool, `tofu validate`, hadolint).
5. **Simulations say they are simulations.** Each states its assumptions. Where a simulator models a real tool,
   its key behaviours are tested against the real tool.
6. **Original writing.** Other courses are a coverage checklist only. Real company facts come from published
   accounts and stay out of the fictional product.
7. **Security content is defensive.** Attack labs run only against disposable local targets.
8. **Contracts first, then parallel agents** with disjoint file ownership, as the Go course did.

## Voice: written by someone who has run it

The course should read as if a DevOps engineer with 20 years of production behind them wrote it.

- **Open with the decision, not the definition.** "A 1% canary tells a small app nothing", not "What is a canary?".
- **Say what to do at each size,** and say plainly when to skip it.
- **Always include "where it still bites" and "when to ignore this lesson".** Knowing the limits is what separates
  experience from documentation.
- **Give the number, and show the arithmetic behind it.**
- **Name the trade-off you accept,** and say where good engineers disagree.
- **Short sentences, no hype, no filler.** Explain a term the first time it is used.
- **Never invent experience.** No made-up war stories, no "when I was on call", no claimed credentials. Authority
  comes from sourced incidents, working models and honest limits.

An experienced operator should review each part before release. Agents can write in this voice but cannot replace
that review.

## Look: quiet, dark, precise

Inspired by the restraint and craft of CRED's products. The buttons follow the idea in its open-source NeoPOP
system. We copy no CRED code, fonts, logos or artwork. The working reference is `design/prototype.html`.

- **Near-black and white, one accent.** Marigold marks only the live, selected or most important thing. Red and
  green mean broken and healthy, nothing else, and always come with words.
- **Square corners and hairlines.** No cards inside cards, no shadows, no gradients except on steel objects.
- **One pressable plank per decision.** It has solid edges and sinks when pressed. Every other action is flat.
- **Type:** Gloock for headlines and big figures, Urbanist for text, JetBrains Mono for code and times. All three
  are open fonts.
- **Lessons are read on white,** because long text is easier there. Labs and incidents are dark.
- **The system is brushed steel,** like a stacked tiffin carrier. Parts the learner has not earned are outlines.
- **Four places to go, one thing to do next.** Search and shortcuts for the rest.
- **Motion only shows change,** and stops when the reader asks for reduced motion.
- **Works on a phone.** Known gap: in the prototype's incident, the graph and the controls do not fit on one phone
  screen. Solve this in Phase 0.

## What brings people back

Built on curiosity, mastery and pride. The evidence for the learning techniques is in
`research/15-landscape-pedagogy.md`, section 4. The rest are design bets to test.

| Element | How it works | Phase |
|---|---|---|
| **Your production** | Home is a running system. Finishing a part turns its outline into steel | 1 |
| **Today's page** | One playable incident of about three minutes, the same for everyone that day. A small pool repeats until it grows | 1 |
| **Commit, then see** | Answer and say how sure you are before anything is revealed | 1 |
| **Beat your run** | Scored on damage and time against an expert run. Replay with a different fix | 1 |
| **Problem first** | Parts open on a failure you cannot fix yet, and lessons end on the next question | 1 |
| **Weekly budget** | You set a target. Missed sessions spend a budget, as downtime does. Nothing resets to zero | 1 |
| **Sure, or right?** | Shows how often you are right when you feel certain | 2 |
| **Starting to fade** | Short reviews of skills just before they slip | 2 |
| **Share without spoilers** | A result as plain text, with the shape of your recovery | 1 |
| **Same failure, your turn** | A link that replays the exact scenario for a colleague | 2 |
| **Learning log** | A plain-text history to keep or paste into a repo | 2 |

**Left out on purpose:** streaks that reset, XP and coins, guilt messages, locked lessons, leaderboards and random
rewards. They raise visits more than skill, and this audience notices.

**Is it working?** Nobody can promise that people will be hooked, so test it. The site has no tracking, so watch 5
developers use the prototype, then 5 to 8 use release 0.1 over two weeks. Look for people who replay an incident
unprompted, come back within a week without a reminder, and explain the idea correctly a week later. If the daily
incident does not bring people back, fix that before building more parts.

## What to reuse from the Go course

| Reuse as is | Adapt | New |
|---|---|---|
| Vite, React, TypeScript, Tailwind, zustand | Lesson schema: add sources, verified date, versions, layer and scale tags | Simulators listed below |
| Isometric scene engine and story player | Glyph set: redraw in steel, add DevOps entities (node, pod, pipeline stage, GPU, region, switch) | Config validators in CI |
| Practice, blueprint, cheatsheet and thinking page logic, restyled | Validators: drop Go checks, add source and freshness checks | Scale-stage view ("show me this at 10,000 users") |
| Progress store, search, spaced review, glossary | XP and streaks: replaced by the weekly budget and calibration | Incident replay format with a moving timeline |
| CI, GitHub Pages deploy, link check | Content guides for the new subject | Home lab tier picker |
| Folder-ownership method for parallel agents | Code editor: YAML, HCL and shell instead of Go | Terminal recordings player |

The Go code runner is not needed.

## Phases

Each phase ends with a working, deployable site and a short review with you.

### Phase 0: foundations

- Create the repo: scaffold from the Go course, strip Go-specific parts, new brand.
- Write `AGENTS.md`, `DECISIONS.md`, `CLAUDE.md`, the content guides and `docs/STATUS.md`.
- Settle the schemas (lesson, story, practice, blueprint, cheatsheet, thinking, incident replay, lab) with the
  new fields. Update the validators.
- Turn `design/prototype.html` into design tokens and components, and redraw the scene engine's glyphs in steel.
- Watch 5 developers use the prototype before building on it (see "Is it working?").
- Define the fictional product (Tiffin, a lunch delivery app, in the prototype), its cast and its scale stages.
- Merge the 600 proposed lessons into one de-duplicated curriculum file with ids, parts, levels and scale tags.
- Spike webernetes for cluster labs: use it, extend it, or write our own model.
- Set up CI and the Pages deploy.
- **Done when:** an empty but complete site builds and deploys, validators run, and the curriculum file is agreed.

### Phase 1: first slice (release 0.1)

Proves the whole model on the two parts that carry the course's main idea.

- **Part 1, judgement: scale, cost and complexity.** Lab: "size this system". Drills: users to requests to
  servers to cost. Blueprint: the product at 100, 10,000 and 1,000,000 users.
- **Part 3, safe delivery.** Lab: rollout and wave planner. Stories: a deploy end to end, a canary, a rollback.
- **Home lab tier 0** (your laptop), so learners can start practising.
- **Two incident replays** from the "config bypasses staged rollout" theme, chosen from track 02's ranked list
  after their sources are verified.
- Rough size: 50 to 60 lessons, 8 stories, 6 incidents, 2 labs, 4 drills, 1 blueprint, 2 cheatsheets, 12 mental
  models.
- **Done when:** all validators pass, every fact has a checked source, and you have used it end to end.

### Phase 2: the machine and the cluster

- Part 2 (Linux and containers), Part 6 (Kubernetes inside), Part 7 (running clusters: HA, K3s, kubeadm,
  Minikube and kind, upgrades, backup).
- The home lab module in full: all eight tiers, the tier picker, and exercises mapped to minimum tier. Includes
  the India pricing pass.
- Part 4 (observability and SRE), since cluster work needs it.
- Simulators: cluster model, Raft and etcd quorum, SLO and burn-rate, queueing and retries.
- Case files: OpenAI December 2024 and other Kubernetes outages.

### Phase 3: data and models

- Part 8 (databases and stateful systems), Part 14 (MLOps), Part 15 (serving models and LLMOps).
- Simulators: database failover and expand/contract migration; GPU serving with batching, memory and cost per
  token.
- Home lab GPU tier exercises.
- Verification of tracks 09 and 12 happens before this phase's writing starts, because those files are the
  weakest sourced.

### Phase 4: infrastructure, networks and money

- Part 5 (infrastructure as code and project structure), Part 9 (networks and your own hardware), Part 10
  (designing for failure), Part 17 (disaster recovery and business continuity, straight after Part 10), Part 12
  (cost and FinOps).
- Simulators: "find the leak" bill lab, commitment planning, "rack it up", cells and shuffle sharding, and
  "choose the recovery strategy" (monthly cost against recovery time and data loss).
- Part 17 is sized from a side project to a bank, and includes the Indian rules (RBI, SEBI, CERT-In).
- Blueprint: cloud against own hardware for the same workload.

### Phase 5: trust, platforms and people

- Part 11 (security and supply chain), Part 13 (platforms and developer experience), Part 16 (people and
  organisations).
- The incident history track in full, and the "how they do it" company profiles.
- Simulator: golden-path design over simulated months.

### Phase 6: real mode and release 1.0

- Optional local companion that creates its own kind or k3d cluster, injects faults and checks outcomes. It
  serves its own UI, binds to loopback only, and refuses to touch any other cluster.
- Capstones: ship it safely, survive the game day, restore for real, zero-downtime migration, serve a model,
  design review.
- Terminal recordings where real output matters.
- Accessibility, small-screen and performance passes; full link check; contributor guide; release.

## How the work is run

- **Per part:** verify the research for that part, write lessons, write interactive content, validate, review.
- **Agents:** a lead owns schemas, validators, routes and the curriculum file. Content agents get disjoint sets
  of files. Fact-check agents run separately from the agents that wrote the text.
- **Git:** small Conventional Commits on branches, pull requests, merge when CI is green. No AI attribution.
- **Docs:** `AGENTS.md`, `DECISIONS.md` and `docs/STATUS.md` are kept current as part of each phase.

## Risks

| Risk | Handling |
|---|---|
| Content goes stale quickly | Verified dates and version tags on every item; CI flags old items; durable ideas kept apart from tool pages |
| Plausible but wrong content | Source gate, config validation, simulator tests against real tools, a "report a mistake" link on every page |
| Scope: 17 parts is a very large course | Phases ship usable releases; the course is worth using after Phase 1 |
| Simulations teach wrong behaviour | Stated assumptions and a fidelity badge per lab |
| webernetes stalls | Decide in the Phase 0 spike; pin a version and wrap it behind our own interface |
| Prices in the home lab and cost parts change | Date every price; keep prices in one data file |
| It looks good but does not hold people | Test with developers after the prototype and after 0.1, before adding parts |
| One maintainer | Strict validators, small parts, contribution guide |

## Open questions that do not block Phase 0

- Whether to add certification mapping (CKA, CKS, CNPE).
- Whether capstones need the local companion or can start as written design reviews.
- Whether to offer an optional AI reviewer for design exercises.
