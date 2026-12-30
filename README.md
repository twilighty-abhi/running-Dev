<div align="center">

# Running Dev

**Learn advanced DevOps by running it.**

Run a product from 100 users to millions. Ship safely, size things honestly, and recover from incidents you can play.

[**Open the course**](https://twilighty-abhi.github.io/running-Dev/)

[![CI](https://github.com/twilighty-abhi/running-Dev/actions/workflows/ci.yml/badge.svg)](https://github.com/twilighty-abhi/running-Dev/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-ffc93c.svg)](LICENSE)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-ffc93c.svg)](CONTRIBUTING.md)

![The front page: Tiffin, a fictional lunch delivery app drawn in steel, with today's incident below it](docs/images/home.png)

</div>

Most DevOps material teaches tools. Running Dev teaches judgement: what to build at your size, what to leave out, and
what to do when it breaks. It is for engineers who already ship software.

## What is in it

- **Lessons** that open with a decision, show the arithmetic, and say what to do at 100, 10,000 and 1,000,000 users.
  Each one also says when to ignore it.
- **Live incidents.** The clock runs and the graphs move while you act. Everyone gets the same one each day.
- **Real outages,** retold step by step from the companies' own reports. You decide before you see what they did.
- **Labs and number drills** for the parts that only make sense when you push on them.
- **Stories, blueprints, cheatsheets and a thinking toolkit.**
- **Honest progress.** A weekly target with an error budget, a check on how often you are right when you feel sure, and
  spaced review. No accounts, no tracking, no streaks that reset.

| A lesson | A live incident |
|---|---|
| ![A lesson with a live calculator](docs/images/lesson.png) | ![An incident with moving graphs](docs/images/incident.png) |

## Status

In active development. [The roadmap](docs/ROADMAP.md) shows what is written and what is next. Everything on the site is
usable today, and unwritten parts are marked.

Most of the content is written with AI agents and checked against the sources listed on each page. It has not all been
reviewed by an outside expert. [Corrections are the most useful contribution you can make.](https://github.com/twilighty-abhi/running-Dev/issues/new?template=content.yml)

## Run it yourself

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/twilighty-abhi/running-Dev.git
cd running-Dev
npm install
npm run dev
```

Lessons are plain Markdown in [`content/lessons`](content/lessons), so you can also read them on GitHub.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [the authoring guide](docs/AUTHORING.md), or pick a
[good first issue](https://github.com/twilighty-abhi/running-Dev/labels/good%20first%20issue).

## Licence

[MIT](LICENSE). Tiffin is fictional. The visual style is inspired by the craft of CRED's products. Running Dev is not
affiliated with CRED or with any company it describes.
