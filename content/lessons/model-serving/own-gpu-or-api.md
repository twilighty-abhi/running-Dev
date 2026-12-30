---
title: A GPU beats an API only when it is busy
summary: Compute your cost per million tokens and the busy share at which owning or renting breaks even.
level: design
minutes: 10
verified: 2026-12-31
terms: [cost per million tokens, utilisation, break-even, serverless inference]
models: [numbers-before-opinions, count-the-pagers]
check:
  - q: A GPU costs $2 an hour and generates 1,000 tokens a second when busy. It is busy 25% of the time. What is the cost per million tokens?
    options: ["About $0.56", "About $2.22", "About $8.00", "About $0.14"]
    answer: 1
    why: 2 / (1,000 x 3,600 x 0.25) x 1,000,000 = 2.22. At full use it would be 0.56.
  - q: Your break-even busy share comes out at 120%. What does that mean?
    options: ["Run two GPUs", "This GPU cannot beat that API price even working flat out", "Lower the latency target", "The API provider must be selling below cost"]
    answer: 1
    why: A share above 100% is impossible. Buy the tokens, unless something other than price decides.
  - q: Which is a good reason to self-host even when it costs more per token?
    options: ["GPUs are interesting", "The data may not leave your network", "The API has an SLA", "Tokens are easier to count"]
    answer: 1
    why: Residency and control are requirements, not preferences, and the price of meeting them can be worth paying.
sources:
  - title: "Runpod: GPU pricing"
    url: https://www.runpod.io/pricing
    note: Hourly rates for RTX 4090 and H100 PCIe on 31 December 2026
  - title: "Together AI: Serverless models"
    url: https://docs.together.ai/docs/serverless-models
    note: Per-token price of a 9 billion parameter model on 31 December 2026
  - title: "Anthropic: Rate limits"
    url: https://platform.claude.com/docs/en/api/rate-limits
    note: Cached input tokens billed at a lower rate
---
The sticker comparison goes: a GPU costs a few dollars an hour and produces thousands of tokens a second, so tokens are nearly free. They are, during the seconds in which someone wants them.

```predict
q: A rented card costs $0.89 an hour. Suppose it generates 1,000 tokens a second when busy. An API sells the same class of model at $0.25 per million output tokens. How busy must your card be to match?
options: ["About 10%", "About 40%", "About 99%", "About 25%"]
answer: 2
why: Flat out it makes 3.6 million tokens an hour, which the API sells for $0.90. You would pay $0.89.
```

## The formula

```
cost per million = price per hour / (tokens a second x 3,600 x busy share) x 1,000,000
break-even share = price per hour x 1,000,000 / (tokens a second x 3,600 x API price per million)
```

The [fit lab](/labs/model-fit) does the first. Set the price per GPU there, and read "tokens a second" as the rate of the whole set of GPUs.

"Tokens a second" means the total across all users in a batch, at your latency target, on your model. Measure it. A figure from a launch post can be several times off yours.

## Two real price tags

Prices read on 31 December 2026. They move monthly, so redo this with today's.

| Case | Full use | At 20% busy |
|---|---|---|
| RTX 4090 at $0.89/h, 1,000 tokens/s (assumed) | $0.25 | $1.24 |
| H100 PCIe at $2.89/h, 3,000 tokens/s (assumed) | $0.27 | $1.34 |

For comparison, Together lists Qwen3.5 9B at $0.17 per million input tokens and $0.25 output. The API also charges for input, and your GPU also spends time reading prompts, so compare a full month of your own traffic, both directions, before deciding.

## What the formula leaves out

- **A spare.** Two replicas for availability double the idle cost of a small service.
- **The people.** Upgrades, drivers, incidents and evals. One engineer's time for a day a week can exceed the GPU bill.
- **Peaks.** You size for the peak and pay through the night. A service used in office hours is busy under a quarter of the week before you count quiet minutes.
- **Discounts on the other side.** Providers often charge less for cached input and for batch jobs.

## When to run it yourself anyway

- Data may not leave your network or region.
- You need a model nobody hosts, such as your own fine-tune.
- You need a version that cannot change under you.
- Load is high, steady and predictable, or you have batch work to fill the nights.

Buy tokens when traffic is small or spiky, when you want the strongest available models, or when nobody will own a GPU at 3 a.m.

A middle path: own the steady base and overflow to an API at peaks. It works, and it gives you two behaviours to test, because the two will not answer alike.

```size
small: An API. The bill is a few dollars and your time is the scarce thing.
medium: An API by default. Self-host one workload if a rule requires it or a month of logs shows the card would be busy.
large: Own the base load where the arithmetic holds per model, reserve capacity, fill quiet hours with batch work, and keep an API as overflow.
```

## Where it bites

The busy share you hope for is rarely the one you get. Compute it from logs: tokens generated last month / (tokens a second x seconds in the month).

Prices move in both directions. GPU rental rates have risen as well as fallen, so do not plan on your hardware getting cheaper to replace. And check that the hosted model is the same precision as the one you tested.

## When to skip it

If a requirement already settles it, such as no data leaving the building, skip the comparison and spend the effort on keeping the GPU busy. If the whole bill is below what an hour of meetings costs, pick the simpler option and revisit when it doubles. More on the money in [GPU and token cost](/learn/cost/gpu-and-token-cost).
