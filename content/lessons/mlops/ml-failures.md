---
title: The expensive model failures were visible in the business first
summary: Take four public failures at their true size and list the operational limit that would have noticed each one sooner.
level: expert
minutes: 10
verified: 2026-12-31
terms: [Zillow, Google Flu Trends, Unity, Epic sepsis model, guardrail]
models: [make-it-visible, blast-radius, trigger-or-loop]
check:
  - q: A model's forecasts are used to spend money automatically. Which control limits the damage when the forecasts go wrong for reasons you cannot yet see?
    options: ["A more accurate model", "A cap on total exposure with a stop rule", "Retraining every hour", "A second dashboard"]
    answer: 1
    why: You cannot promise the forecast. You can decide in advance how much it is allowed to cost.
  - q: A vendor reports strong results for its model. You plan to use it on your own customers. What do you do first?
    options: ["Trust the reported score", "Measure it on your own data, and keep measuring", "Retrain it without checking", "Wait for complaints"]
    answer: 1
    why: Performance depends on the population. A score measured elsewhere is a hope.
  - q: What did Zillow itself give as the reason for closing Zillow Offers?
    options: ["A long software outage in its pricing system", "Home prices were far harder to forecast than expected", "A data breach", "A new law that limited buying homes online"]
    answer: 1
    why: The company's words were about the unpredictability of forecasting, which is wider than a single bug in a model.
sources:
  - title: "Zillow Group: Q3 2021 results and plan to wind down Zillow Offers"
    url: https://investors.zillowgroup.com/news-and-events/news/news-details/2021/Zillow-Group-Reports-Third-Quarter-2021-Financial-Results--Shares-Plan-to-Wind-Down-Zillow-Offers-Operations/default.aspx
    note: The reason given, the Q3 write-down and the workforce reduction
  - title: "Zillow Group: Q3 2021 shareholder letter"
    url: https://www.sec.gov/Archives/edgar/data/1617640/000161764021000085/exhibit993.htm
    note: Errors in both directions, the swing in unit economics against the guardrails
  - title: "Zillow Group: annual report for 2021"
    url: https://www.sec.gov/Archives/edgar/data/1617640/000161764022000013/z-20211231.htm
    note: Inventory write-downs of 407.9 million dollars for the year
  - title: "Unity: Q1 2022 prepared remarks"
    url: https://s205.q4cdn.com/200788659/files/doc_events/2022/05/Q1-2022-Prepared-Remarks.pdf
    note: The two issues, the estimated impact and the planned monitoring
  - title: "Lazer and others: The parable of Google Flu, traps in big data analysis"
    url: https://gking.harvard.edu/files/gking/files/0314policyforumff.pdf
    note: Persistent overestimation and changes in the search algorithm
  - title: "Wong and others: External validation of a widely implemented proprietary sepsis prediction model"
    url: https://pmc.ncbi.nlm.nih.gov/articles/PMC8218233/
    note: Performance at one health system, alerts and missed cases
---
Public accounts of model failures shrink to a headline: the algorithm went wrong. Read the primary sources and each is narrower and more useful than that. What they share is that the damage was measured in money or patients, and the question for you is what would have said so sooner.

```predict
q: Zillow bought homes using price forecasts. Its forecasts missed. Which failing does the company's own letter describe?
options: ["Always pricing homes far too high", "Missing in both directions at times", "A single bad release", "A leaked dataset"]
answer: 1
why: The letter says it could not accurately forecast future prices at different times in both directions. That is volatility, not a stuck bias.
```

## Zillow Offers, 2021

Zillow bought homes, expecting to sell them some months later near its forecast. In November 2021 it announced it would close that business and cut about a quarter of the company's staff. It had written down about 304 million dollars of inventory in the third quarter for homes bought above its current estimate of their selling price; the write-downs for the year came to 407.9 million.

The company's explanation was that "the unpredictability in forecasting home prices far exceeds what we anticipated". Its letter says unit economics swung from well above the target to an expected loss, against guardrails of plus or minus 2 percentage points around break-even. It does not say a model had a bug.

**For an operator:** the outcome of each purchase was known months later, so by the time the labels arrived, many more homes had been bought on the same forecasts. A forecast that spends money needs a limit on open exposure and a rule for stopping. It is also worth reasoning, though the letter does not put it this way, that sellers are keener to accept an offer that is too high than one that is too low.

## Unity, 2022

Unity told investors of two problems in its advertising tools: a platform fault that reduced the accuracy of one product, and the loss of part of its training data's value, "due, in part, to us ingesting bad data from a large customer". It estimated the impact of the two together at about 110 million dollars in 2022. The figure is not the price of one bad file.

Its stated remedy was monitoring, alerting and recovery for such data. **For an operator:** check inputs per source, and be able to remove one source's data from a training set and rebuild.

## Google Flu Trends

Google estimated flu levels from search terms. By early 2013 it was predicting more than double the doctor visits that official surveillance reported, and it had been too high in 100 of 108 weeks from August 2011. The researchers who examined it named two causes: trusting big data as a replacement for measurement, and a search engine that kept changing, so that the meaning of its inputs changed.

**For an operator:** your inputs come from a product that other people are improving. Compare with a trusted measure on a schedule.

## A sepsis alert

Researchers at Michigan Medicine tested a widely used commercial model that warns of sepsis, on their own patients. Its ranking score (AUC, where 0.5 is a coin toss and 1 is perfect) was 0.63, substantially worse than its developer reported. At the threshold in use it alerted on 18% of hospital stays and still missed 67% of sepsis cases. This was one health system.

**For an operator:** a model you buy needs a gate on your data, and alert volume is part of quality.

## The pattern

| Ask of your own system | If nobody can answer |
|---|---|
| What business number moves first when this model is wrong? | Add it beside the technical dashboard |
| How much can it cost before a person must approve more? | Set a cap |
| Which input could change without anyone telling us? | Check it and write a contract |
| What runs if we switch the model off today? | Build the fallback |

```size
small: One outcome number reviewed weekly by a person who can switch the model off.
medium: Outcome alerts by slice, caps on automated actions, and a tested fallback per model.
large: Exposure limits set by the business, independent checks against a trusted measure, and drills where a model is withdrawn.
```

## Where it still bites

Outcome alerts are late by the length of your label delay. Where the delay is months, the cap does the work that monitoring cannot.

Hindsight makes each of these look obvious. At the time, growth was good and the dashboards were green. Agree the stop rule while everyone is calm.

## When to ignore this lesson

A model whose mistakes are cheap and reversed with one click does not need exposure limits. Ask what the worst week could cost, and size the process to that.
