---
title: Count what one successful task costs, not what a token costs
summary: Price idle GPUs and API tokens honestly, and pick the levers that lower the cost of a finished task.
level: design
minutes: 9
verified: 2026-12-31
applies: AWS us-east-1 and Claude API list prices, December 2026
terms: [cost per task, prompt caching, batch API, model routing, idle GPU, token budget]
models: [numbers-before-opinions]
check:
  - q: A cheap model succeeds half the time and costs $0.01 a try. A dearer one succeeds 95% of the time at $0.015. Which costs less per success?
    options: ["The cheap one", "The dearer one", "They are equal", "It cannot be computed"]
    answer: 1
    why: 0.01 / 0.5 = $0.020 and 0.015 / 0.95 = $0.016. Retries and failures belong in the price.
  - q: A GPU instance costs $6.88 an hour and serves a tool used 8 hours a day, 5 days a week. About what share of the month is idle?
    options: ["25%", "50%", "76%", "95%"]
    answer: 2
    why: 40 of 168 hours is 24% use, so about 76% is paid and idle, before counting quiet minutes.
  - q: Which change helps a long system prompt that every request repeats?
    options: ["A higher temperature", "Prompt caching with an unchanging prefix", "A larger GPU", "Longer output"]
    answer: 1
    why: Cached input is billed at a fraction of the input price, if the repeated part is identical and reused while it is kept.
sources:
  - title: "Claude API pricing"
    url: https://platform.claude.com/docs/en/about-claude/pricing
    note: Input, output, cache and batch prices used in the examples
  - title: "AWS price list: Amazon EC2, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.csv
    note: The p5.4xlarge hourly rate
  - title: "FinOps Foundation: FinOps Framework"
    url: https://www.finops.org/framework/
    note: Unit economics applied to technology spend
---
AI bills come in two shapes. A GPU charges by the hour whether or not anyone asks it anything. An API charges by the token, so a longer prompt or a retry loop raises the bill at once. Both hide the only number a business cares about: the cost of one thing done right.

```predict
q: An on-demand p5.4xlarge with one H100 is $6.88 an hour. Left running for a month with no requests, what does it cost?
options: ["About $500", "About $1,500", "About $5,000", "Nothing until used"]
answer: 2
why: 730 hours x $6.88 = $5,022.
```

## The GPU side

Utilisation is the whole story. [Own GPU or API](/learn/model-serving/own-gpu-or-api) gives the break-even formula. The cost levers, in order:

1. Turn off what is idle: notebooks, demo endpoints, finished training nodes. Alert on a GPU that has done nothing for an hour.
2. Share: several small models on one card, or [hardware partitions](/learn/model-serving/sharing-gpus).
3. Batch the work that can wait, and run it in quiet hours.
4. Scale to zero where a cold start of minutes is acceptable.

## The token side

Suppose a support assistant handles 1 million requests a month, each with a 20,000 token fixed prefix, 500 tokens of new input and 500 of output, on Claude Sonnet 5.6 at $2 and $10 per million tokens.

- No caching: 20.5 billion input x $2 = $41,000, plus 0.5 billion output x $10 = $5,000. Total $46,000.
- Prefix cached, read at $0.10 per million: $2,000 for the prefix, $1,000 new input, $5,000 output. About $8,000, plus cache writes at $2.50 per million each time the cache has to be filled.

The cache works only if the prefix is byte for byte the same. A timestamp at the top of the prompt removes the saving.

Other levers: a batch API is half price for work that can wait. Route easy requests to a small model. Cap output length. Trim history that agents resend every turn.

## Price the task

`cost per successful task = all model calls, retries and failures included / tasks completed correctly`

Measure it on your own [evals](/learn/model-serving/evals-as-gates). A cheaper model that needs three tries, or a human to repair its answer, is not cheaper.

Then limit it. A budget per key, per user and per agent run stops a loop or a stolen key from spending a month's money in a night. An agent needs a maximum number of steps as much as it needs a token limit.

```size
small: An API with a spending limit on the account. Turn on caching. Do not rent a GPU for a prototype.
medium: Cost per task for each feature, per-user quotas, a small model for the easy share, batch for offline work.
large: A gateway that meters and limits by team, caching and routing measured against evals, reserved GPU capacity only where logs show it stays busy.
```

## Where it still bites

Model prices and GPU rates change often, in both directions, so revisit the choice and do not hard-code it. A router adds its own failure mode: the small model answers the hard question, confidently. Check quality per route, not overall.

## When to ignore this lesson

While you are learning whether the feature is any good, use the strongest model and keep the bill small by keeping the users few. Optimise a thing people have shown they want.
