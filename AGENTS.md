# AGENTS.md

Guidance for coding agents and people working in this repository.

- What it is: [README.md](README.md). How it is built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). How to write
  content: [docs/AUTHORING.md](docs/AUTHORING.md). Why things are as they are: [DECISIONS.md](DECISIONS.md). What is
  next: [docs/ROADMAP.md](docs/ROADMAP.md).
- Curriculum: `content/course.yaml`. A lesson exists once its file does.

## Commands

```
npm run dev          # http://localhost:5173
npm run typecheck
npm test             # models, games, store, drills
npm run check        # content rules; add a path filter: npm run check -- lessons/kubernetes
npm run build
npm run smoke        # built site in Chrome, two widths; pass paths to limit, --all for every page
npm run links        # external links
```

## Rules

- Read the source before writing a fact. See "Facts" in the authoring guide.
- Never publish or quote the contents of `research/`. It is private, unverified and ignored by Git.
- Models in `src/sims`, `src/games`, `src/labs` and `src/drills` stay pure, with tests for each claim the text makes.
- When several agents work at once, each owns separate files. One of them, the lead, owns `content/course.yaml`,
  `src/types.ts`, `src/styles.css`, `scripts/` and all Git commits.
- Small Conventional Commits on a branch, one pull request per piece of work, merged when CI is green. No AI attribution.
