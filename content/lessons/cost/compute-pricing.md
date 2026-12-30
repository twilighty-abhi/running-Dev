---
title: Every cheap machine is cheap because you gave something up
summary: Choose between on-demand, commitments, spot, Arm and burstable instances by naming what each one takes from you.
level: design
minutes: 10
verified: 2026-12-31
applies: AWS, Google Cloud and Azure list terms, December 2026
terms: [on demand, spot, savings plan, committed use discount, Graviton, Arm, burstable, CPU credits]
models: [numbers-before-opinions, blast-radius]
check:
  - q: A t3.large in unlimited mode runs at 80% CPU all day, every day. What is true?
    options: ["It throttles to 30%", "It costs more than an m5.large", "It is free above baseline", "It is cheaper than any fixed instance"]
    answer: 1
    why: AWS puts the break-even with an m5.large at 42.5% average CPU. Above that, surplus credits cost more than the difference in hourly price.
  - q: A commitment gives 40% off. Below what share of the hours used does it cost more than on demand?
    options: ["40%", "50%", "60%", "90%"]
    answer: 2
    why: You pay 60% of list for every hour, used or not. On demand costs 100% of list for used hours only, so they cross at 60% use.
  - q: A fleet of 40 spot machines is one instance type in one zone. What is the main risk?
    options: ["The price is higher there", "They can all go at once", "Spot machines are slower", "The notice is longer"]
    answer: 1
    why: Capacity is reclaimed pool by pool, so one shortage takes them together. Many types and zones spread the bet, and an on-demand base keeps the essentials up.
sources:
  - title: "AWS price list: Amazon EC2, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.csv
    note: Linux on-demand hourly rates and surplus credit prices, published December 2026
  - title: "AWS Savings Plans: plan types"
    url: https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html
    note: Up to 66% for Compute and 72% for EC2 Instance Savings Plans
  - title: "Amazon EC2: unlimited mode for burstable instances"
    url: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances-unlimited-mode-concepts.html
    note: Surplus credits and the 42.5% break-even for t3.large against m5.large
  - title: "Amazon EC2 Spot Instances"
    url: https://aws.amazon.com/ec2/spot/
    note: Discount of up to 90%
  - title: "Amazon EC2: Spot interruption notices"
    url: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html
    note: Two minutes, best effort
  - title: "Google Cloud: Spot VMs"
    url: https://docs.cloud.google.com/compute/docs/instances/spot
    note: Discount of up to 91%, preemption notice and shutdown period
  - title: "Microsoft Learn: Azure Spot Virtual Machines"
    url: https://learn.microsoft.com/en-us/azure/virtual-machines/spot-vms
    note: Eviction with 30 seconds' notice and no availability guarantee
---
There is no discount without a price. A commitment takes your freedom to change, spot takes your certainty that the machine stays, a burstable instance takes your right to be busy. Choose by which of those you can spare.

```predict
q: A web server averages 70% CPU around the clock. Which is likely the cheapest of these two on AWS?
options: ["A burstable t3.large in unlimited mode", "A fixed m5.large", "They cost the same", "The t3.large, because it is smaller"]
answer: 1
why: A t3.large is cheaper per hour, but above 42.5% average CPU the surplus credits make it the dearer one.
```

## The menu

| Choice | Discount, up to | You give up |
|---|---|---|
| On demand | none | money |
| Flexible commitment (AWS Compute Savings Plan) | 66% | a fixed spend per hour for 1 or 3 years |
| Narrow commitment (AWS EC2 Instance Savings Plan) | 72% | also the instance family and region |
| Spot | 90% AWS, 91% Google Cloud | the promise that it stays |

"Up to" is the best family on the longest term. Read the rate for your own machine.

A commitment is paid for every hour, used or not. With discount `d`, it wins only if you use it more than `1 - d` of the time. At 40% off, more than 60%. [Commitments](/learn/cost/commitments) does this properly.

## Spot: read the contract

AWS sends a notice two minutes before it takes an instance back, on a best effort basis. Azure gives 30 seconds. Google's Spot VMs get a shutdown period of up to 30 seconds, and you can ask for a 120 second notice before it. None promises capacity.

Spot suits work that can stop and be redone: CI runners, batch jobs, stateless web servers behind a load balancer. Keep quorum members and single database instances off it. Mix many instance types and zones, and hold an on-demand base big enough for the part that must not fail. Play [the spot wave incident](/incident/spot-wave) to feel why.

## Arm, newer generations

In us-east-1, an m7g.xlarge (AWS's Arm chip, Graviton) is $0.1632 an hour against $0.2016 for an m7i.xlarge, 19% less. An m8g.large is $0.0898 against $0.1058 for m8i.large, 15% less.

Cheaper per hour is not cheaper per request. Benchmark your own service. The costs are real too: multi-architecture images, native libraries, agents from vendors. Managed databases and caches are the easy first step, because you have nothing to rebuild.

## Burstable traps

A t3.large has a baseline of 30% of each vCPU. In unlimited mode, which is the default for T3 and newer, work above baseline averaged over 24 hours is billed at $0.05 per vCPU-hour on Linux.

At 100% all day: $0.0832 + 2 vCPUs x 0.70 x $0.05 = $0.1532 an hour, against $0.096 for an m5.large. You pay 60% more for the "small" machine.

In standard mode the trap turns round: no extra charge, and the instance slows to baseline when credits run out, usually at your peak.

```size
small: On demand, one small burstable or a flat-price host. Do not commit and do not run spot under your only server.
medium: Put CI and batch on spot. Commit to the floor you have seen for three months. Try Arm on the managed database at its next change.
large: A mix of commitments for the floor, on demand for growth, spot for interruptible work across many pools. Run an Arm migration as a project with benchmarks.
```

## Where it still bites

Spot prices and availability move, and the hour when capacity is short is often the hour you are busy. A fallback to on demand must be automatic and tested. Some licences and agents are priced by host or core, so many small cheap machines can raise another line.

## When to ignore this lesson

If compute is a small share of the bill, this is the wrong lever. Sort the bill first. And if the whole fleet is two servers, the difference between these choices may be tens of dollars a month, less than the time spent choosing.
