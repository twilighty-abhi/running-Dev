# Architecture

A static single-page app. There is no server. Content is files, and progress lives in the browser.

```
content/          what the course says (Markdown and YAML); course.yaml is the curriculum
src/types.ts      the content contracts
src/data.ts       lazy loaders, one chunk per content file
src/store.ts      progress, review schedule, weekly budget (localStorage)
src/scene/        the isometric scene engine: glyphs, geometry, renderer
src/sims/         live incidents: one pure model per file, plus the player
src/games/        quick games: pure rules (*.ts) and views (*.tsx)
src/rank.ts       levels and badges, worked out from progress
src/labs/         labs: a pure model (*.ts) and a view (*.tsx) for each
src/drills/       number drills, seeded
src/widgets/      small calculators that lessons embed
src/pages/        routes
scripts/          content pipeline (content-lib, content-plugin), checks and smoke test
```

## How content becomes pages

`scripts/content-plugin.ts` is a Vite plugin. It turns each Markdown or YAML file into a JavaScript module at build time:
Markdown is rendered, code is highlighted, and fenced blocks such as `predict` and `scene` become data that components
draw. No Markdown parser ships to the browser. Raw HTML in content is escaped. The plugin also builds a light index for
navigation and a separate search index, which loads when search opens.

## Rules

- **Models are pure and tested.** A simulation is plain TypeScript with no React in it. Tests prove that an expert
  recovers, that doing nothing does not, and that tempting wrong moves fail for the reason the text gives.
- **Every model states its assumptions on the page.** Nothing simulated is presented as a real system.
- **Colour is never the only signal.** States also have words. Motion shows change, and stops when the reader asks for
  less of it.
- **Levels and badges are computed from progress, never stored,** so they cannot be lost or disagree with it.
- **Works with a keyboard, at 375 px wide, and without an account.**
- **Few dependencies.** React, React Router and two fonts ship to the browser. Think hard before adding another.

## Look

The course is set at lunch, so it looks like it: marigold, ink, cobalt and tomato, with lunch boxes and servers drawn in
the same isometric style. The tokens are at the top of `src/styles.css`.

- **The ground says where you are.** `.sun` (marigold) opens and invites, `.night` (dark) is on-call work, and paper is for
  reading. Dark mode swaps the paper, and the other two stay.
- **Use the tokens.** `--pop` marks the selected thing, `--red` means broken, `--ok` means healthy, and `--c1` to `--c4`
  are chart colours. A chart gets a `Legend`, which draws the colour instead of naming it.
- **One `.go` button per decision.** Every other button is quiet.
- **Type.** Anek Latin, wide for headings and normal for text. JetBrains Mono for code and times.

## Adding a game

1. Write the rules or the questions as plain TypeScript in `src/games/<name>.ts`, with an explanation for each answer.
2. Write a view, in `Clock.tsx`, `Puzzles.tsx`, `Calls.tsx` or `Rounds.tsx`, and list it in `src/pages/Games.tsx`. `Shell.tsx`
   has what they share: progress marks, the explanation after an answer, and the score at the end.
3. Add it to `src/games/catalog.ts`, in one of the three sets. It joins the daily rotation, search and the smoke test.
4. Test what the text claims in `src/games/games.test.ts`: that it can be won, and that the lazy way does not win.

## Adding a live incident

1. Write `src/sims/<id>.ts` exporting a `Sim` (see `src/sims/types.ts` and `retry-storm.ts`).
2. Add it to `src/sims/index.ts`. It joins the daily rotation.
3. Add tests for the tempting wrong moves in `src/sims/sims.test.ts`. The general tests run by themselves.

## Adding a lab

Write the model and its tests, then a view, then an entry in `src/labs/catalog.ts` with the assumptions spelled out.
