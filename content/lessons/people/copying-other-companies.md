---
title: The Spotify model was a snapshot that Spotify's own people say not to copy
summary: Test a borrowed practice against your own problem before you rename anyone.
level: design
minutes: 8
verified: 2026-12-31
terms: [Spotify model, squads, tribes, guilds, chapters, cargo cult, matrix organisation]
models: [chestertons-fence, smallest-version, one-way-door]
check:
  - q: A company renames its teams "squads" and its departments "tribes". Releases still need three other teams. What changed?
    options: ["Autonomy", "The vocabulary", "Lead time", "Ownership"]
    answer: 1
    why: Dependencies, approvals and ownership decide how work flows. None of them moved.
  - q: A well known company publishes how it manages incidents. What is the best first question before adopting it?
    options: ["How many of its engineers endorse it?", "What problem did it solve for them, and do we have that problem?", "Which tools do they use?", "Can we adopt all of it at once, for consistency?"]
    answer: 1
    why: A practice is an answer. Without the matching question you take the cost and may get none of the benefit.
  - q: Which is the safest way to try a borrowed practice?
    options: ["Announce it company wide with new titles", "One or two teams, a stated problem, a measure and a date to decide", "Hire a consultancy to install it", "Wait until the whole industry has adopted it"]
    answer: 1
    why: It is cheap to reverse and you learn something either way.
sources:
  - title: "Kniberg and Ivarsson: Scaling Agile at Spotify (October 2012)"
    url: https://blog.crisp.se/wp-content/uploads/2012/11/SpotifyScaling.pdf
    note: The original description, including that it was a snapshot of a journey in progress
  - title: "Jeremiah Lee: Spotify's Failed #SquadGoals"
    url: https://www.jeremiahlee.com/posts/failed-squad-goals/
    note: A former employee's account, with quotes from coaches and a co-author of the paper
---
In October 2012 Henrik Kniberg and Anders Ivarsson described how Spotify organised more than 30 teams: squads, tribes, chapters and guilds. The pictures were clear and the names were fun. Companies far from music streaming redrew their charts to match.

The paper had warned them. It called itself a snapshot of a journey in progress, said Spotify had not invented a model, and said things would have changed by the time you read it.

```predict
q: Joakim Sundén, an agile coach at Spotify from 2011 to 2017, is quoted on the original paper. What did he say?
options: ["It described a proven system", "They were not doing it even then", "It was written to hire people"]
answer: 1
why: In full, part ambition and part approximation, and people struggled to copy something that did not really exist.
```

## What went wrong there

Jeremiah Lee joined Spotify in 2017 as a product manager and published an account in 2020. It is one person's experience with quotes from colleagues, not a study. Its points are worth testing against your own plans.

- **A matrix caused the trouble the names hid.** Engineers reported to chapter leads outside their team, so no single engineering manager answered for a team's delivery.
- **Autonomy came without the rest.** The parts on alignment and accountability were never written up.
- **Collaboration was assumed.** Teams chose their own ways of working and then struggled to work with each other.
- **The names made it hard to criticise.** Changing a process meant changing the company's identity.

Some of the underlying ideas are sound and older than the paper: long lived teams with the skills to ship, and groups that share craft across them.

## Why copies fail

You see the structure. You do not see what made it bearable: the product, the hiring, the tooling, the history, the workarounds everyone knows and nobody presents at conferences. Published accounts also lean toward what a company is proud of.

The same applies to any famous chart, Google's SRE teams included. Ask of each practice:

1. What problem did it solve for them?
2. Do we have that problem? What is our evidence?
3. What did it depend on that we lack?
4. What is the smallest part that would test it?
5. What would make us stop, and by when?

## A worked case

Suppose Tiffin, with 25 engineers, wants guilds so that teams stop solving the same problem three times. The smallest test is one monthly hour on one topic, say deployment, with an owner for the notes. After three months, count the duplicated work it prevented or ended. No titles change, and stopping costs one calendar entry.

```size
small: Copy nothing structural. Talk to each other.
medium: Borrow one practice at a time, named after what it does, with a review date.
large: Pilot in two different teams, publish what failed, and keep job titles and reporting lines out of the experiment.
```

## Where it still bites

A borrowed model often arrives from the top with a budget and a consultant. Arguing that it is a snapshot will not stop it. Asking for a stated problem and a measure is harder to refuse.

Shared words have value. If an industry name saves a paragraph of explanation, use it, and check that both sides mean the same thing.

## When to ignore this lesson

Cheap, reversible practices such as a written handover or a demo day need no analysis. Try them. Save the questions for anything that changes who reports to whom, because that is slow to undo and people pay for the mistake.
