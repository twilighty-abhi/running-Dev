<div align="center">

# Running Dev

**The advanced DevOps course for working engineers.**

Learn to size systems, ship safely, and fix production when it breaks. Free and open source, with no sign-up.
You should already know Git, containers and basic CI.

[**Open the course**](https://twilighty-abhi.github.io/running-Dev/)

[![CI](https://github.com/twilighty-abhi/running-Dev/actions/workflows/ci.yml/badge.svg)](https://github.com/twilighty-abhi/running-Dev/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-ffc42e.svg)](LICENSE)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-ffc42e.svg)](CONTRIBUTING.md)

![The front page: what the course covers, next to a live incident with its graph and four possible causes](docs/images/home.png)

</div>

Most DevOps material teaches tools. Running Dev teaches judgement: what to build at your size, what to leave out, and
what to do when it breaks. It is for engineers who already ship software.

## What is in it

- **259 lessons in 18 parts,** about 40 hours of reading, that open with a decision, show the arithmetic, and say what to do at 100, 10,000 and 1,000,000 users.
  Each one also says when to ignore it.
- **Twenty live incidents.** The clock runs and the graphs move while you act. Everyone gets the same one each day.
- **Fifteen real outages,** retold step by step from the companies' own reports. You decide before you see what they did.
- **Fourteen quick games** that take one to four minutes: scale through a lunch rush, judge a canary, solve a cold case,
  pack a cluster, lead a team for twelve weeks. One of them is picked for everyone each day.
- **16 labs and five number drills** for the parts that only make sense when you push on them.
- **Stories, decisions, blueprints, capstones, cheatsheets and a thinking toolkit.**
- **A home lab guide** for any budget, and [`rundev`](companion), a small tool that creates a real Kubernetes cluster on
  your laptop, breaks it and checks your repair.
- **Honest progress.** A weekly target with an error budget, a check on how often you are right when you feel sure, and
  spaced review. Levels and badges come from what you finished and are never taken away. No accounts, no tracking.

| A lesson | A live incident | The games |
|---|---|---|
| ![A lesson with a live calculator](docs/images/lesson.png) | ![An incident with moving graphs](docs/images/incident.png) | ![Fourteen quick games](docs/images/games.png) |

## Status

Complete, and not yet reviewed by outside experts. That review is what stands between 0.9 and 1.0: see
[the roadmap](docs/ROADMAP.md).

Most of the content was written with AI agents and checked against the sources listed on each page. [Corrections are the most useful contribution you can make.](https://github.com/twilighty-abhi/running-Dev/issues/new?template=content.yml)

## Run it yourself

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/twilighty-abhi/running-Dev.git
cd running-Dev
npm install
npm run dev
```

Lessons are plain Markdown in [`content/lessons`](content/lessons), so you can also read them on GitHub.

## What it covers

| | |
|---|---|
| **Foundations** | Judgement: scale, cost and complexity. Safe delivery. Linux and containers |
| **Operating** | Observability and SRE. Infrastructure as code. Kubernetes inside. Running clusters. Databases |
| **Surviving** | Networks and your own hardware. Designing for failure. Disaster recovery. Security |
| **Leading** | Cost and FinOps. Platforms and developer experience. People and organisations |
| **Models** | MLOps. Serving models and LLMOps |
| **Practice** | Your home lab |

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [the authoring guide](docs/AUTHORING.md), or pick a
[good first issue](https://github.com/twilighty-abhi/running-Dev/labels/good%20first%20issue).

## Licence

[MIT](LICENSE). Tiffin is fictional. Running Dev is not affiliated with any company it describes.
