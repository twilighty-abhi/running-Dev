---
title: Serverless wins until your average load pays for a server
summary: Compute the request rate where a function and a container cost the same, then check what the sum leaves out.
level: design
minutes: 8
verified: 2026-12-31
applies: AWS Lambda, Fargate and Cloud Run list prices, December 2026
terms: [serverless, Lambda, Fargate, Cloud Run, break-even, concurrency, GB-second]
models: [numbers-before-opinions, smallest-version]
check:
  - q: A function costs $2 per million requests. Two always-on containers cost $80 a month. About where do they cross?
    options: ["4 million requests a month", "40 million requests a month", "400 million requests a month", "160 requests a month"]
    answer: 1
    why: 80 / 2 = 40 million. Below that the function is cheaper, above it the containers are, if they can carry the peak.
  - q: A request spends 180 of its 200 ms waiting on a database. Why can per-instance concurrency matter so much to cost?
    options: ["It makes the database faster", "One instance shares the wait", "It removes the request fee", "Waiting is never billed"]
    answer: 1
    why: A function bills each waiting request separately. An instance that serves ten at once shares one bill among them.
  - q: A product has traffic for ten minutes an hour and nothing otherwise. Which usually costs less?
    options: ["Three large servers", "Scale to zero", "A three-year commitment", "Two always-on containers"]
    answer: 1
    why: Idle time is the thing serverless does not charge for. A fixed floor pays for the other fifty minutes.
sources:
  - title: "AWS price list: AWS Lambda, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/us-east-1/index.csv
    note: GB-second and request prices
  - title: "AWS price list: Amazon ECS and Fargate, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/us-east-1/index.csv
    note: Fargate vCPU and memory hourly prices
  - title: "AWS price list: Elastic Load Balancing, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSELB/current/us-east-1/index.csv
    note: Application Load Balancer hourly and LCU prices
  - title: "Google Cloud Run pricing"
    url: https://cloud.google.com/run/pricing
    note: Request-based and instance-based billing rates
---
Serverless charges for work and nothing for waiting around. A server charges for existing. The winner depends on one number, your average request rate against the price of a small floor, and you can compute it in two minutes.

```predict
q: A 512 MB function runs for 200 ms. Two small containers (1 vCPU, 2 GB each) run all month. About how many requests a month make them cost the same?
options: ["About 400,000", "About 4 million", "About 40 million", "About 4 billion"]
answer: 2
why: The function is about $1.87 per million and the pair about $72 a month, so they cross near 39 million, or 15 a second on average.
```

## The sum

Lambda x86 is $0.0000166667 per GB-second and $0.20 per million requests.

`0.5 GB x 0.2 s x $0.0000166667 + $0.0000002 = $0.00000187`, or $1.87 per million.

Fargate x86 is $0.04048 per vCPU-hour and $0.004445 per GB-hour. Two tasks, because one is not redundant:

`2 x (0.04048 + 2 x 0.004445) x 730 hours = $72 a month`

They cross at 72 / 1.87 = 39 million requests a month. Add a load balancer to the container side ($16 plus usage) and it is nearer 47 million. Put an API gateway in front of the function and it moves the other way.

Then check two things. Can the two containers carry your **peak**, not your average? And is 200 ms the real duration, including slow downstream calls?

## Concurrency changes the answer

Cloud Run's request-based rates are $0.000024 per vCPU-second, $0.0000025 per GiB-second and $0.40 per million requests (us-central1, before the free tier).

At 1 vCPU, 512 MiB and 200 ms, one request at a time costs about $5.45 per million. With ten requests overlapping in an instance, the instance time is shared and it falls to about $0.90. For work that mostly waits on a database, that difference is larger than the choice of cloud.

## What the sum leaves out

- **Operations.** A function has no host to patch and no cluster to upgrade. An hour a month of your time is worth more than the gap at small scale.
- **Downstream.** A function that scales to a thousand copies can open a thousand [database connections](/learn/databases/connections-and-pooling).
- **The ceiling.** Scaling with no limit is also billing with no limit. Set one, as in [guardrails](/learn/cost/guardrails).
- **The other meters.** Logs, NAT and gateway requests can exceed the compute.

```size
small: Serverless or a flat-price platform. The floor of two always-on containers is money for idle time.
medium: Do the sum per service. Steady high-volume endpoints move to containers; spiky jobs and glue stay as functions.
large: Usually containers or a cluster for the base load, functions for events and bursts. Revisit when a single function appears in the top ten lines.
```

## Where it still bites

Per-step billing punishes chatty designs. A pipeline that pays a transition, a request and a storage write for every frame or record can cost many times a single process doing the same loop. Look for large objects passed between functions.

## When to ignore this lesson

If you need long connections, local disk, a GPU or a runtime the platform does not offer, the shape decides before the price does. And if both options cost under $100 a month, pick the one your team can debug.
