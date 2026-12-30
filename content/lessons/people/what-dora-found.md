---
title: DORA found things that travel together, not a proof of what causes what
summary: Use the research to choose what to try, and know how far each finding can carry an argument.
level: expert
minutes: 10
verified: 2026-12-31
applies: DORA reports 2024 and 2025
terms: [DORA research, elite performers, clusters, correlation, survey, seven team profiles]
models: [numbers-before-opinions, make-it-visible]
check:
  - q: A director says "DORA proves that trunk-based development causes higher profit". What is the most accurate reply?
    options: ["That is correct, because the sample is very large and spans many years", "A survey found them associated, so try it and watch our own numbers", "The research is worthless, because it rests entirely on a survey", "It holds only for the teams that DORA has classed as elite performers"]
    answer: 1
    why: A large sample narrows the uncertainty of an association. It does not turn it into a cause, and dismissing it throws away useful evidence.
  - q: In DORA's 2024 clusters, the "high" group had a change fail rate of 20% and the "medium" group 10%. What does this tell you?
    options: ["The data must be wrong, since a higher level cannot do worse", "Medium teams should copy high teams in every practice they have", "Clusters are groups found in the answers, not rungs on a ladder", "Change fail rate says little about delivery and can be dropped"]
    answer: 2
    why: Clustering groups similar answers. A group can be faster and also break more often.
  - q: Your manager wants every team "elite" by December. What is the best counter-proposal?
    options: ["Each team improves its own trend on one constraint, judged by that team", "Teams are ranked monthly on the five metrics", "Only deployment frequency is targeted", "Wait for the next report's thresholds"]
    answer: 0
    why: Level names come from one year's respondents, and targets invite gaming. A team's own trend on its own bottleneck is both honest and useful.
sources:
  - title: "DORA: Software delivery performance metrics"
    url: https://dora.dev/guides/dora-metrics/
    note: The five metrics, speed and stability moving together, and the listed pitfalls
  - title: "DORA: A history of the software delivery metrics"
    url: https://dora.dev/guides/dora-metrics/history/
    note: How definitions changed from 2014 to 2024
  - title: "DORA 2024 Accelerate State of DevOps report"
    url: https://services.google.com/fh/files/misc/2024_final_dora_report.pdf
    note: Four clusters and their thresholds, and how respondents are recruited
  - title: "DORA 2025 State of AI-assisted Software Development"
    url: https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf
    note: Seven team profiles, credible intervals, and the note on comparisons against effects
  - title: "Keunwoo Lee: review of Accelerate"
    url: https://keunwoo.com/notes/accelerate-devops/
    note: The detailed critique of survey measures, selection and replication
---
DORA (DevOps Research and Assessment) has surveyed people about how they deliver software since 2014. It is the best broad evidence the field has, and it is routinely quoted as if it were physics.

The useful position is between those two. Take its direction seriously. Treat its numbers as descriptions of who answered.

```predict
q: In DORA's 2025 report, what share of respondents said AI had increased their productivity?
options: ["About 30%", "About 55%", "More than 80%"]
answer: 2
why: More than 80% perceived an increase. Note the verb. It is what people reported, not a measured output, and a later lesson shows the two can disagree.
```

## What holds up reasonably well

- **Speed and stability are not a fixed trade.** DORA's repeated finding is that for most teams the measures move together: top performers do well on all of them, weak ones badly.
- **Heavyweight external approval goes with worse delivery**, without a lower failure rate. See [change approval](/learn/people/change-approval).
- **Culture and working practices go with delivery performance**, again and again across years.

The five measures themselves are defined and collected in [pipeline metrics](/learn/safe-delivery/pipeline-metrics). The set has moved: change fail rate did not cluster with the others in 2014, "time to restore" became failed deployment recovery time in 2023, and rework rate arrived in 2024. A trend drawn across those years compares different things.

## What the method can and cannot do

Respondents are volunteers, reached through posts, email and word of mouth, topped up by recruited panels. One person answers for how their team performs. The analysis finds which answers go together.

That has three limits.

**Association is not cause.** Good teams may adopt a practice because they are good. Money, staffing or calm leadership may produce both the practice and the result. The 2025 report says so itself: it speaks of comparisons and declines to call them effects, while admitting it sometimes slips into causal words.

**Self-report bends.** A happy engineer may rate everything higher. Keunwoo Lee's review of the *Accelerate* book presses this point, and also that the full questions and data were not released, so outsiders could not repeat the analysis.

**The sample is not the industry.** It is the people who chose to answer a DevOps survey.

## "Elite" is not a standard

The 2024 report found four clusters in that year's answers.

| Level | Lead time | Deploys | Change fail rate | Recovery | Share |
|---|---|---|---|---|---|
| Elite | under 1 day | on demand | 5% | under 1 hour | 19% |
| High | 1 day to 1 week | daily to weekly | 20% | under 1 day | 22% |
| Medium | 1 week to 1 month | weekly to monthly | 10% | under 1 day | 35% |
| Low | 1 to 6 months | monthly to half-yearly | 40% | 1 week to 1 month | 25% |

Look at the failure column. "High" breaks more often than "medium". These are groups that emerged from the data, not a ladder. In 2025 the report replaced the four levels with seven team profiles that also weigh burnout, friction and product results. So "we want to be elite" now points at a label the newer report does not use.

## How to argue with it honestly

Say "teams that do X tended to report Y", then "so we will try X on one service for a quarter and watch Y". Write down beforehand what would make you stop. Your own before and after is weak evidence too, but it is about your system.

```size
small: Skip the reports. Ask what slowed the last release and fix that.
medium: Borrow the ideas with the most support (small changes, peer review, fast rollback) and track your own trend for them.
large: Run your own short survey beside system data, per team, and publish method and limits with every chart.
```

## Where it still bites

Good evidence gets used as a club. "Research says" ends discussions that should have started. The person quoting a percentage should be able to say the year, the sample and whether it was measured or reported.

A lack of proof cuts both ways. There is no randomised trial for approval boards either.

## When to ignore this lesson

If nobody is proposing to set targets or cite the research in a budget, you do not need its method section. Practise the basics, which are cheap to try and cheap to reverse.
