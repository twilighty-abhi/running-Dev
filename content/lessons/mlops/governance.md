---
title: If you cannot rebuild a decision, you cannot defend it
summary: Know which records an engineer must keep for the EU AI Act and bank model risk guidance, and how to answer "why was I refused?".
level: design
minutes: 10
verified: 2026-12-31
applies: "Regulation (EU) 2024/1689 as amended by 2026/1744; US SR 26-2"
terms: [EU AI Act, high-risk, model risk management, SR 26-2, audit log, post-market monitoring, model inventory]
models: [one-way-door, blast-radius, make-it-visible]
check:
  - q: A customer asks why they were refused credit eight months ago. Which record matters most?
    options: ["The accuracy of the model that is live today", "The inputs, output and model version then", "The server's CPU graph", "The training code's latest commit"]
    answer: 1
    why: Today's model and today's data may answer differently. Only the record of that moment shows what happened.
  - q: When do the EU AI Act's duties for high-risk systems listed in Annex III, such as credit scoring of people, start to apply?
    options: ["2 February 2025", "2 August 2026", "2 December 2027", "2 August 2030"]
    answer: 2
    why: The 2026 amendment moved them from August 2026 to December 2027.
  - q: A US bank says its chatbot is covered by SR 26-2. Is it?
    options: ["Yes, it covers every model a bank uses", "No, generative and agentic AI are out of scope", "Only if the bank is above 1 billion dollars", "Only if it is open source"]
    answer: 1
    why: The guidance says so plainly. That does not mean the chatbot needs no controls.
sources:
  - title: "Regulation (EU) 2026/1744, the Digital Omnibus on AI"
    url: https://eur-lex.europa.eu/eli/reg/2026/1744/oj
    note: New application dates for high-risk obligations
  - title: "Regulation (EU) 2024/1689, the AI Act"
    url: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
    note: Annex III uses such as credit scoring and recruitment, post-market monitoring, penalties
  - title: "AI Act Service Desk: Article 12, record-keeping"
    url: https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-12
    note: Automatic logging over the lifetime of a high-risk system
  - title: "AI Act Service Desk: Article 26, obligations of deployers"
    url: https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-26
    note: Deployers keep logs at least six months
  - title: "AI Act Service Desk: Article 73, serious incidents"
    url: https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-73
    note: Reporting deadlines of 15, 10 and 2 days
  - title: "Federal Reserve: SR 26-2, Revised Guidance on Model Risk Management"
    url: https://www.federalreserve.gov/supervisionreg/srletters/sr2602.htm
    note: Replaces SR 11-7, scope, materiality, effective challenge
---
This is an engineer's reading, not legal advice. Whether a law covers your system is a question for a lawyer. Whether you can produce the records when they ask is a question for you, and it has to be answered before the decision is made. Logs you did not keep cannot be created later.

```predict
q: An auditor asks you to show why a loan was declined last April. You have the model registry and today's customer database. Is that enough?
options: ["Yes, rerun the model on the customer's record", "No, you do not know what the model saw then", "Yes, the registry holds every decision", "Yes, if accuracy is high"]
answer: 1
why: A rerun uses today's facts. You need what the model saw then.
```

## The minimum record

For every decision: time, model version, the input values as used, the output, the threshold applied, and whether a person overrode it. For every model version: code commit, [data snapshot](/learn/mlops/versioning-data), image digest, metrics by group, who approved it, when it went live and when it was retired. Plus one list of all models, each with an owner and a risk level.

```json
{"ts":"2026-04-12T09:14:03Z","model":"credit-limit","version":14,"features":{"months_active":7,"late_payments":2},
 "score":0.31,"threshold":0.40,"decision":"decline","override":null,"request_id":"r-8f31"}
```

These logs hold personal data. Limit who reads them, set how long they live, and delete on schedule.

## The EU AI Act

It sorts systems by risk. Annex III names high-risk uses, among them hiring people and scoring their creditworthiness. A delivery estimate is not on that list.

The dates moved in 2026. Regulation 2026/1744 set the high-risk duties to apply from **2 December 2027** for Annex III systems, and from **2 August 2028** for AI inside products that other EU law already regulates. Much of the rest of the Act, including the transparency rules of Article 50, has applied since 2 August 2026. Older articles that give August 2026 for high-risk duties are out of date.

For a high-risk system, engineers can expect to build:

- Automatic event logging over the life of the system (Article 12).
- Log keeping of at least six months, by providers and by deployers, unless other law says otherwise.
- Monitoring after release, with a written plan (Article 72).
- A way to report serious incidents (Article 73): within 15 days of awareness in general, 10 days where a person has died, 2 days for the most widespread or critical cases.

Risk management, data governance, documentation and human oversight are required too. Fines for breaking providers' or deployers' duties can reach 15 million euros or 3% of worldwide annual turnover, whichever is higher.

## Banks in the United States

In April 2026 the Federal Reserve, OCC and FDIC replaced SR 11-7 with revised guidance, SR 26-2. It is expected to matter most to banks above 30 billion dollars in assets, it says it does not set enforceable standards, and it leaves generative and agentic AI out of scope.

Its ideas are good practice anywhere. Rigour follows **materiality**: how much money or how many people a model touches, and what it is used for. And **effective challenge**: someone competent and independent examines the model and has the standing to force a change.

```size
small: A table of your models with an owner and what each decides, and a decision log with model version. Ask early whether any use is on the high-risk list.
medium: Retention and access rules on decision logs, a model card per release, and a second person who can block a release that affects people.
large: An inventory with risk tiers, approval in the release pipeline, independent validation for the top tier, and an incident path that legal has rehearsed.
```

## Where it still bites

Logging the inputs is not the same as explaining the outcome. A large model can be reproducible and still give no reason a person understands. If you must give reasons, choose a model that allows it.

A vendor's model leaves you with duties and little insight. Ask what they log, what they will tell you, and test it on your own data.

## When to ignore this lesson

A model that orders a menu needs a version number in the log and no committee. Applying bank process to it teaches people to route around the process, which then fails where it counts.
