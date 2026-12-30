---
title: Your bill is a list of design decisions with prices on them
summary: Split any line into usage times rate, read the export, and decide who can change which half.
level: recap
minutes: 8
verified: 2026-12-31
applies: AWS us-east-1 list prices, December 2026
terms: [usage type, cost and usage report, Cost Explorer, unblended cost, billing export]
models: [numbers-before-opinions, follow-one-request]
check:
  - q: A service sends 2 TB a month through a NAT gateway at $0.045 per GB processed. A team buys a one-year compute commitment. What happens to the NAT line?
    options: ["It falls by the commitment discount", "It does not change", "It falls, because the servers are cheaper", "It rises with the commitment"]
    answer: 1
    why: The commitment changes the rate of compute only. NAT processing is its own meter, and only less traffic through it, or a different route, changes that line.
  - q: Last month's bill rose 30%. Which question splits the problem fastest?
    options: ["Which team owns the account", "Did the quantity used go up, or the price per unit", "Is there a discount we have not bought", "Which region is cheapest"]
    answer: 1
    why: The two have different causes and different owners. Usage is a change in what the system does, and rate is a change in what you pay for each unit.
  - q: Why group a bill by usage type rather than by service alone?
    options: ["Usage type is the thing that is metered, so it points at a behaviour", "Services are not listed on the invoice", "Usage types are cheaper", "Only usage types can be tagged"]
    answer: 0
    why: A large EC2 line can be instances, disks, snapshots or traffic. The usage type says which, and each has a different fix.
sources:
  - title: "AWS price list: Amazon VPC and EC2, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.csv
    note: Usage type names and unit prices, published December 2026
  - title: "AWS Data Exports: CUR 2.0 line item columns"
    url: https://docs.aws.amazon.com/cur/latest/userguide/table-dictionary-cur2-line-item.html
    note: The columns used in the query
  - title: "AWS Cost Explorer pricing"
    url: https://aws.amazon.com/aws-cost-management/aws-cost-explorer/pricing/
    note: The $0.01 charge for each API request
  - title: "FinOps Foundation: FinOps Framework"
    url: https://www.finops.org/framework/
    note: Usage optimisation and rate optimisation as separate capabilities
---
Nobody designs a bill, but every line on it was designed. Someone chose a subnet, a log level, a replica count, and each choice turned a meter. Read the bill that way and it becomes the most honest architecture diagram you have.

Each line is one multiplication: **usage x rate**, plus any commitment you paid for and did not use.

```predict
q: A month's bill has $4,000 of compute and $900 of NAT gateway processing. Which single change removes the most NAT cost for the least work?
options: ["Buy a one-year commitment", "Add a storage gateway endpoint", "Move to a cheaper instance type", "Turn on detailed billing"]
answer: 1
why: If that NAT traffic is mostly to object storage, a free route carries it. A commitment and a smaller instance do not touch the NAT meter.
```

## Two halves, two owners

**Usage** is what the system does: hours running, gigabytes stored or moved, requests made. Engineers control it. **Rate** is the price of one unit: list price, commitment discount, spot, negotiated terms. Whoever buys controls that.

Work on usage first. A three-year discount on a server that should not exist locks the waste in for three years.

An example at us-east-1 list prices: NAT gateway processing is $0.045 per GB. At 20 TB a month that is 20,000 x 0.045 = $900, plus $0.045 an hour (about $33 a month) for each gateway. No discount you can buy from a menu makes that $900 small. A route change can.

## Read the line, not the total

The invoice groups by service, which is too coarse. The **usage type** names the meter: `NatGateway-Bytes`, `DataTransfer-Regional-Bytes` (between zones), `EBS:SnapshotUsage`, `BoxUsage:m7i.xlarge`.

For a first look, ask the API. Each request costs $0.01.

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost UsageQuantity \
  --group-by Type=DIMENSION,Key=SERVICE Type=DIMENSION,Key=USAGE_TYPE \
  --output json
```

For real work, turn on the detailed export (CUR 2.0 through Data Exports) into a bucket and query it. Then you can name the resource behind a line:

```sql
SELECT line_item_usage_type,
       line_item_resource_id,
       SUM(line_item_usage_amount)   AS quantity,
       SUM(line_item_unblended_cost) AS cost
FROM cur2
WHERE line_item_usage_start_date >= TIMESTAMP '2026-11-01'
  AND line_item_usage_start_date <  TIMESTAMP '2026-12-01'
GROUP BY 1, 2
ORDER BY cost DESC
LIMIT 20;
```

Resource IDs must be switched on when you create the export. Google Cloud and Azure have billing exports with the same shape: a row for each meter, with quantity and cost.

## Three passes over a new bill

1. Sort usage types by cost. The top ten are usually most of the money.
2. For each, write one sentence: what behaviour turns this meter? If nobody can, that is your first task.
3. Compare two months by quantity, not only cost. A quantity that doubled while traffic did not is a bug or a leftover.

Unblended cost shows an upfront fee on the day you paid it. Amortised cost spreads it over the term. Use amortised to compare months, or a renewal will look like an incident.

```size
small: Open the billing page monthly and read every line. Set one alert. No tooling.
medium: Turn on the detailed export now, because it starts from the day you enable it. Review the top ten usage types monthly, with an engineer in the room.
large: Load exports into your own warehouse, normalise across providers (FOCUS is the open format), and give each team its own view with an owner for each large line.
```

## Where it still bites

Some lines hide the behaviour behind them. Traffic between zones arrives as one usage type, whichever of thirty services caused it; you need flow logs or mesh metrics to split it. The data is also late, often by hours and sometimes by a day, so it explains last week better than the last ten minutes.

List prices differ by region and change. Treat every number here as an example and check your own price sheet.

## When to ignore this lesson

At a few hundred dollars a month, do not build a warehouse or a dashboard. Read the invoice, delete what you do not recognise after checking it, and go back to the product. Practise on [find the leak](/labs/find-the-leak), where looking also costs time.
