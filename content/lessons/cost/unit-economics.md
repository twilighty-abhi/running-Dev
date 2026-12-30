---
title: A bill means nothing until you divide it by something
summary: Compute cost per request, per customer and per tenant, and tell healthy growth from waste.
level: design
minutes: 9
verified: 2026-12-31
terms: [unit economics, cost per request, cost per customer, gross margin, tenant, fixed cost, marginal cost]
models: [numbers-before-opinions]
check:
  - q: The bill rose from $10,000 to $14,000 while orders rose from 1 million to 2 million. What happened to cost per order?
    options: ["Up 40%", "Down 30%", "Unchanged", "Down 50%"]
    answer: 1
    why: It went from 1.0 cents to 0.7 cents. A rising total with a falling unit cost is healthy growth.
  - q: Fixed cost is $3,000 a month and each customer adds $0.50. What does each cost at 1,000 customers and at 100,000?
    options: ["$3.50 and $0.53", "$0.50 and $0.50", "$3.00 and $0.03", "$3.50 and $3.50"]
    answer: 0
    why: 3,000 / 1,000 + 0.50 = 3.50, and 3,000 / 100,000 + 0.50 = 0.53. The fixed part shrinks with size.
  - q: One tenant on the cheapest plan makes 40% of all queries. What does per-tenant cost show that the total hides?
    options: ["The bill is too high", "That tenant may cost more than they pay", "The database is slow", "The plan has too few features"]
    answer: 1
    why: Averages spread heavy users over everyone. Attributing by a usage driver finds the ones priced below their cost.
sources:
  - title: "FinOps Foundation: FinOps Framework"
    url: https://www.finops.org/framework/
    note: Unit economics as a capability
  - title: "The Frugal Architect: laws of frugal architecture"
    url: https://thefrugalarchitect.com/laws/
    note: Make cost grow along the dimension that earns money
  - title: "AWS Billing: cost allocation tags"
    url: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html
    note: Grouping spend by tag for the numerator
---
"We spend $40,000 a month" is not good or bad. $40,000 for 40 million orders is a tenth of a cent each. For 40,000 orders it is a dollar each, and the business may be losing money on every one.

```predict
q: Traffic doubled and the bill rose 60%. A manager asks for an investigation into the rise. What do you say first?
options: ["The rise is a problem", "Cost per request fell by 20%", "Buy commitments at once", "Move to another region"]
answer: 1
why: 1.6 / 2 = 0.8. The system became cheaper per unit, which is what you want from growth. Then look at what is fixed and what is not.
```

## Pick the unit the business sells

Orders, active users, documents processed, gigabytes backed up. A request is a fine engineering unit, but a product person cannot act on it.

1. Count the unit in the application. A counter for completed orders, not for HTTP calls.
2. Take the cost of the service from the bill, by tag or account.
3. Divide, daily or weekly, and plot it beside the total.

`cost per order = cost of serving orders / completed orders`

Count only successful units. Retries and failures cost money and should raise the number.

## Fixed and marginal

`unit cost = fixed / units + marginal`

Fixed cost is what you pay with no traffic: the standby database, the control plane, the NAT gateways. Marginal cost is what one more order adds.

Suppose Tiffin, our lunch app, has $2,000 of fixed cost and 2 cents of marginal cost per order. At 20,000 orders a month each order costs 12 cents. At 500,000 it costs 2.4 cents. Nobody optimised anything.

This tells you where to work. When fixed dominates, remove standing parts. When marginal dominates, make each request cheaper.

## Cost per tenant

Shared systems hide who is expensive. Attach a tenant ID to requests, then split shared cost by a driver that tracks it: database time, rows, bytes. Exactness is not the aim. Within 20% is enough to show that one customer costs ten times the median.

Then act: a limit, a plan change, or a fix to the query they exercise.

## Gross margin

For software sold as a service, `gross margin = (revenue - cost of serving) / revenue`. Production hosting, third-party APIs and model tokens are part of the cost of serving. Saving $5,000 a month on $50,000 of revenue adds ten points.

A budget per unit also gives design review a test: "this feature may add at most 0.3 cents to an order".

```size
small: Divide the monthly bill by paying customers, once a month, on paper.
medium: Cost per order for the main service, on a dashboard, reviewed with the product team.
large: Unit cost per product and tenant, a target for each, and alerts on the ratio rather than only the total.
```

## Where it still bites

Allocation rules are choices, and a team can improve its number by pushing cost into the shared bucket. Show the unallocated share. Unit cost also moves for reasons nobody caused, such as a quiet month against the same fixed floor.

## When to ignore this lesson

Before you have customers, the unit cost is a large number divided by nearly nothing. Watch the total and the trend. Start dividing when someone would change a price or a design because of the answer. See [users are not requests](/learn/judgement/users-are-not-requests) for turning one into the other.
