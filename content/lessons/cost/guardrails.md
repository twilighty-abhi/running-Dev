---
title: A budget alert is a letter that arrives after the fire
summary: Layer limits, caps and kill switches that act faster than spend can grow, and decide what is allowed to stop.
level: design
minutes: 10
verified: 2026-12-31
applies: AWS Lambda and Budgets, Google Cloud spend caps, December 2026
terms: [budget, spend cap, quota, concurrency limit, kill switch, anomaly detection, recursive loop, bill shock]
models: [blast-radius, make-it-visible]
check:
  - q: A function starts looping at midnight. The only guardrail is a monthly budget alert. When might you hear?
    options: ["Within a second", "Hours later, after billing data catches up", "Never, budgets cannot email", "Before the first invocation"]
    answer: 1
    why: AWS says budget data updates up to three times a day, and charges themselves reach billing with a delay.
  - q: What stops a runaway Lambda function at once?
    options: ["Raising its memory", "Setting its reserved concurrency to 0", "Creating a budget", "Deleting its log group"]
    answer: 1
    why: Zero reserved concurrency throttles every new invocation and keeps the code, so you can fix and restore it.
  - q: Why is a hard spend cap a risk as well as a protection?
    options: ["It costs extra", "It can stop real customers", "It removes backups", "It raises unit prices"]
    answer: 1
    why: A cap is a planned outage. Choose which workloads may be stopped by money and which must not.
sources:
  - title: "AWS: managing costs with AWS Budgets"
    url: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
    note: Updates up to three times a day, and the delay before notification
  - title: "AWS Lambda: recursive loop detection"
    url: https://docs.aws.amazon.com/lambda/latest/dg/invocation-recursion.html
    note: What is stopped after about 16 invocations, and what is not detected
  - title: "Google Cloud: spend cap budgets"
    url: https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps
    note: Eligible services, estimated costs and limitations
  - title: "The Register: a free trial experiment ends with a $72,000 bill"
    url: https://www.theregister.com/2020/12/10/google_cloud_over_run/
    note: The 2020 case, as told by the founder
  - title: "AWS Budgets: budget actions"
    url: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html
    note: Applying a deny policy when a threshold is crossed
---
In the cloud, a bug can buy things. The controls most teams set up first are reports about money already spent. What saves you is a limit on the thing doing the spending.

In December 2020 The Register reported a founder's account of a test on Google Cloud Run and Firestore. A crawler followed pages that linked back to each other. The default allowed 1,000 instances. A $7 budget alert was set. Billing took about a day to sync, and the bill was about $72,000.

```predict
q: Which would have limited that loss most?
options: ["A lower budget figure", "A maximum instance count set low for a test", "Daily review of the billing page", "A second alert address"]
answer: 1
why: An instance limit acts at once and bounds the rate of spend. Every other option waits for billing data.
```

## Layers, fastest first

| Layer | Example | Acts in |
|---|---|---|
| In code | recursion depth, retries with backoff, per-user quota | instantly |
| Platform limit | Lambda reserved concurrency, Cloud Run max instances, autoscaling maximum | instantly |
| Query or job cap | bytes-billed limit, job timeout | instantly |
| Policy | deny unused regions and large GPU types | at creation |
| Usage alarm | invocations, egress bytes, tokens per minute | minutes |
| Budget, anomaly detection | spend against plan | hours to a day |

Every autoscaler needs a maximum. Pick it from the largest load you expect, times two.

Alarm on **usage**, not only money. Invocations ten times normal shows in minutes.

## What providers do for you

Lambda stops some loops: if a function is invoked about 16 times in the same chain through SQS, SNS or S3, it stops the next one. A loop through DynamoDB or another service is not detected.

Budget updates on AWS happen up to three times a day, so a budget is a backstop. Budget actions can apply a deny policy, which blocks new resources.

Google Cloud made spend caps generally available in October 2026. They pause a service when estimated spend passes the amount. They cover a short list, including Cloud Run, Cloud Run functions and the Gemini APIs, one project and one service per cap, and enforcement is not instant: overage is billed.

## The kill switch

Write it before you need it, and try it once.

```bash
# stop new invocations, keep the code and settings
aws lambda put-function-concurrency \
  --function-name thumbnailer \
  --reserved-concurrent-executions 0

# stop a queue from feeding it
aws lambda update-event-source-mapping \
  --uuid 1a2b3c4d-1111-2222-3333-abcdefabcdef \
  --no-enabled
```

The same idea elsewhere: set maximum instances to the minimum allowed, scale to zero, revoke the leaked key, block at the edge.

```size
small: A budget alert, a low maximum on everything that scales, and keys that are not in the repository.
medium: Separate sandbox account with tight limits, usage alarms on the three biggest meters, anomaly detection per service, a written kill switch.
large: Limits as policy across accounts, per-team budgets with named owners, automated responses for non-production, and a drill now and then.
```

## Where it still bites

A limit set for launch day chokes a real success. Limits need an owner and a review. Stolen credentials start resources in regions you never watch, so deny unused regions rather than monitoring them.

## When to ignore this lesson

A flat-price server cannot produce a surprise bill, only a slow or dead service. If that is what you run, watch for that instead. The loop story is in "The loop that ran all night".
