# Architecture

A static single-page app. There is no server. Content is files, and progress lives in the browser.

```
content/          what the course says (Markdown and YAML); course.yaml is the curriculum
src/types.ts      the content contracts
src/data.ts       lazy loaders, one chunk per content file
src/store.ts      progress, review schedule, weekly budget (localStorage)
src/scene/        the isometric scene engine: glyphs, geometry, renderer
src/sims/         live incidents: one pure model per file, plus the player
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
- **One accent.** Marigold marks the selected, live or most important thing. Red means broken, green means healthy.
- **Works with a keyboard, at 375 px wide, and without an account.**
- **Few dependencies.** React, React Router and three fonts ship to the browser. Think hard before adding another.

## Adding a live incident

1. Write `src/sims/<id>.ts` exporting a `Sim` (see `src/sims/types.ts` and `retry-storm.ts`).
2. Add it to `src/sims/index.ts`. It joins the daily rotation.
3. Add tests for the tempting wrong moves in `src/sims/sims.test.ts`. The general tests run by themselves.

## Adding a lab

Write the model and its tests, then a view, then an entry in `src/labs/catalog.ts` with the assumptions spelled out.
