# Contributing to Running Dev

Thank you for helping. Corrections, clearer explanations, new incidents and code are all welcome.

## Report a mistake

Use the [content report](https://github.com/twilighty-abhi/running-Dev/issues/new?template=content.yml). Say which page,
what is wrong, and link a source if you have one. You do not need to write the fix.

## Change something

1. For anything larger than a small fix, open or pick an issue first, so that nobody does the same work twice.
2. Fork the repository and create a branch: `content/canary-size`, `feat/quorum-lab`, `fix/search-focus`.
3. Make the change. Lessons and other content follow [docs/AUTHORING.md](docs/AUTHORING.md). Code follows
   [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
4. Run the checks:
   ```bash
   npm run typecheck && npm test && npm run check && npm run build && npm run smoke
   ```
   `npm run smoke` needs Google Chrome.
5. Open a pull request that links the issue. Keep it to one thing.

## Commits

Small [Conventional Commits](https://www.conventionalcommits.org/): `content(kubernetes): add lesson on finalizers`,
`fix(sims): stop the clock when the tab is hidden`. Say what changed and, if it is not obvious, why.

## What we will not merge

- Facts without a source that the author has read.
- Text or diagrams copied from other courses, books or blogs. Retell it, and credit the source.
- Invented personal experience, vendor advertising, or working exploits.
- Tracking, accounts, or anything that needs a server to read a lesson.

## AI assistance

You may use AI tools. You are responsible for the result: open the sources, run the code, and read every line before you
submit it.

By contributing you agree that your work is released under the [MIT licence](LICENSE). Please follow the
[code of conduct](CODE_OF_CONDUCT.md).
