---
title: DevOps is a fix for two teams being paid to disagree
summary: Name the conflict DevOps answered, and check which part of it your own organisation still has.
level: recap
minutes: 7
verified: 2026-12-31
terms: [DevOps, Three Ways, CALMS, silos, wall of confusion]
models: [find-the-constraint, follow-one-request]
check:
  - q: Developers are measured on features shipped and operations on uptime. A new team called DevOps is placed between them. What is the most likely effect?
    options: ["The conflict ends, because one team owns the handover", "A third queue appears, and the two sets of goals stay as they were", "Releases speed up, because the new team specialises in them", "Uptime falls, because operations loses control"]
    answer: 1
    why: The conflict came from the goals. A team in the middle adds a handover and leaves both goals in place, unless it builds things that let the others share the work.
  - q: A team speeds up its build from 20 minutes to 5. Changes still reach users after two weeks. Which of the Three Ways was missed?
    options: ["Optimise the whole path, not one station in it", "Amplify feedback from production", "Practise recovering from failure", "Automate everything that can be automated"]
    answer: 0
    why: The first way is about the whole flow. Making one step faster while work waits elsewhere changes little that a user can see.
  - q: Which statement about the word DevOps is safest?
    options: ["It is a job title whose scope is agreed across the whole industry", "It is a specific toolchain that teams install to deliver software", "It answers slow flow and weak feedback between building and running", "It has now been fully replaced by the newer platform engineering"]
    answer: 2
    why: There is no specification. Titles and tools vary widely, while the problem it addresses is the same.
sources:
  - title: "Allspaw and Hammond: 10+ deploys per day, dev and ops cooperation at Flickr (Velocity 2009 slides)"
    url: https://paulhammond.org/2009/06/velocity/10deploys.pdf
    note: The conflict, the tools, the culture list and the framing of change and stability
  - title: "Gene Kim: The Three Ways"
    url: https://itrevolution.com/articles/the-three-ways-principles-underpinning-devops/
    note: Flow, feedback, and continual experimentation and learning
  - title: "Google SRE Workbook: How SRE relates to DevOps"
    url: https://sre.google/workbook/how-sre-relates/
    note: The CALMS list, and the warning that renaming changes little
---
Give one group a reward for change and another a reward for stability, and you have scheduled a fight. Developers push releases, operations slows them, releases get bigger and rarer, and bigger releases break more. Each side now has proof that the other is the problem.

DevOps is the name for getting out of that loop. You do not need the history to use it, but you do need to know which part of the loop you are still in.

```predict
q: In 2009, two engineers from Flickr told a conference how often they deployed. What did the title of their talk claim?
options: ["10 or more deploys a week", "10 or more deploys a day", "100 deploys a day"]
answer: 1
why: The talk was "10+ deploys per day". The number got attention. Most of the slides are about shared tools and how two groups treat each other.
```

## What Flickr actually said

John Allspaw and Paul Hammond rejected the idea that operations exists to keep the site stable. Its job, and development's, is to enable the business, and the business needs change. Change also causes most outages. So either you discourage change, or you lower the risk of each one with tools and culture.

Their tool list still reads well: automated infrastructure, shared version control, one step build and deploy, feature flags, shared metrics, and chat that shows deploys and alerts to everyone. Their culture list is shorter: respect, trust, a healthy attitude to failure, and no blame.

One line is worth pinning up. Developers should remember that someone else will probably be woken when their code breaks.

## Three ways, one order

Gene Kim's version has three principles.

| Way | What it asks | A Monday version |
|---|---|---|
| Flow | Optimise the whole path, and do not pass known defects on | [Find where a change waits](/learn/people/flow) |
| Feedback | Shorten and amplify signals from right to left | Show authors the errors from their own release |
| Learning | Experiment, practise, and improve daily work | Fix one cause from the last incident, then rehearse |

You will also meet CALMS: culture, automation, lean, measurement, sharing. It works as an audit list. It does not tell you what to do first. Start with flow, because it shows you where the other two are needed.

## What the word means now

The word covers a job title, a toolchain, a team and a way of working. Arguing about it is rarely worth an afternoon. Ask concrete things instead:

- Who finds out first that a release broke something, and can they undo it?
- What does a developer wait on to get a change to users?
- Who is woken at night, and can that person fix the cause?

Google's SRE Workbook warns against renaming people and expecting results. An operations team that is now called DevOps, with the same queue and the same goals, is the same team.

```size
small: You are both sides already. Keep it that way, script the deploy, and look at production after each release.
medium: Give each service one team that ships it and hears about its failures. Share one repository, one dashboard and one incident channel.
large: Keep product teams accountable for their services and give them a platform that makes the safe way the easy way. Watch for new walls between platform, security and product.
```

## Where it still bites

The conflict comes back whenever goals split again. A security team rewarded only for findings, or a platform team rewarded only for adoption, rebuilds the wall in a new place.

Shared responsibility can also turn into everyone doing everything. A developer who must learn networking, storage, policy and on-call before shipping a form has been handed the wall to carry. That is the argument for [platforms](/learn/platforms/thinnest-viable-platform).

## When to ignore this lesson

Some separation is deliberate. An auditor may require that the author of a change cannot approve it alone, and a specialist team may run a database for thirty others. Neither is a failure, as long as nobody is rewarded for keeping the other side waiting.
