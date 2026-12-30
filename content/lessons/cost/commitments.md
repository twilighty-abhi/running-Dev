---
title: Commit to the floor, never to the peak
summary: Choose how much to commit, for how long and in what steps, and know when a discount becomes a loss.
level: design
minutes: 9
verified: 2026-12-31
applies: AWS Savings Plans, Google Cloud CUDs, Azure reservations, December 2026
terms: [commitment, coverage, utilisation, effective savings rate, laddering, reservation, break-even]
models: [one-way-door, numbers-before-opinions]
check:
  - q: A commitment gives 28% off. How much of it must you use to break even?
    options: ["28%", "50%", "72%", "100%"]
    answer: 2
    why: You pay 72% of list for all of it. Below 72% use, on demand would have been cheaper.
  - q: Coverage is 95% and utilisation is 60%. What is wrong?
    options: ["Too little is committed", "Too much was committed", "Nothing is wrong", "The term is too short"]
    answer: 1
    why: Coverage says how much of your usage is discounted. Utilisation says how much of what you bought you use. Low utilisation is money lost.
  - q: You plan to move half your workload to Arm and resize next quarter. When should you buy a three-year, family-specific commitment?
    options: ["Now, to start saving", "After the changes, when the new floor is visible", "Never", "Halfway through the migration"]
    answer: 1
    why: Commit after rightsizing and migration. Otherwise you have promised to pay for the old shape.
sources:
  - title: "AWS Savings Plans: plan types"
    url: https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html
    note: Flexibility and maximum discount of each plan
  - title: "Google Cloud: committed use discounts for Compute Engine"
    url: https://docs.cloud.google.com/compute/docs/instances/committed-use-discounts-overview
    note: 28% and 46% flexible discounts for most series, and resource-based commitments
  - title: "Microsoft Learn: changes to the Azure reservation exchange policy"
    url: https://learn.microsoft.com/en-us/azure/cost-management-billing/reservations/reservation-exchange-policy-changes
    note: Exchange restrictions from 1 February 2027
---
A commitment is a bet that you will keep using something. It pays when you are right and charges you in full when you are wrong. Bet only on the part of your usage that has been there every hour.

```predict
q: Your compute use runs between $4 and $10 an hour. Which level of commitment is the safest start?
options: ["$10, to cover everything", "$7, the average", "About $4, what is always running", "Nothing is ever safe"]
answer: 2
why: Usage below the floor is used every hour, so it always earns the discount. Above it, some hours are paid and empty.
```

## The break-even

With discount `d`, a committed unit is worth it if used more than `1 - d` of the hours.

Google Cloud's flexible discount for most machine series is 28% for one year and 46% for three. So one year needs more than 72% use and three years more than 54%. AWS and Azure discounts vary with family and term, so read your own rate.

To find the right level, sort a month of hourly usage from high to low. Commit up to the level that is exceeded at least `1 - d` of the time.

## Three numbers

- **Coverage:** share of eligible usage that is discounted.
- **Utilisation:** share of the commitment you actually use.
- **Effective savings rate:** `1 - what you paid / what on demand would have cost`.

The third is the honest one. Coverage can be raised by overbuying and utilisation by underbuying.

## Order and shape

1. Delete waste.
2. Rightsize and finish migrations.
3. Commit, starting with the most flexible plan you can use.
4. Buy in slices, say a quarter of the target every quarter. Something always expires soon, so you can follow usage down.

A slice plan gives up some discount at the start. It buys the right to change your mind.

Try the futures in the [commitment planner](/labs/commitments): steady growth, a move away, a fix that halves usage. A three-year promise that looks best in the first two can lose money in the others.

## Read the exit

Most commitments cannot be cancelled. Google says so plainly for resource-based ones. Microsoft has announced that reservations bought from 1 February 2027 cannot be exchanged where a savings plan covers the service. If your plan relied on swapping, check the current policy before you buy.

```size
small: Do not commit until the same thing has run for six months and you would be surprised to lose it.
medium: A one-year flexible plan at or just under the floor. Review every quarter.
large: A laddered portfolio with an owner, targets for coverage and effective savings rate, and a check of every large roadmap change before buying.
```

## Where it still bites

The floor moves for reasons outside engineering: a lost customer, a product shut down, your own optimisation project succeeding. Negotiated spend commitments across the whole bill carry the same risk on a bigger scale, and a shortfall is still paid.

## When to ignore this lesson

A short runway changes the sum. A discount that needs 30 months to matter is a loan you give your provider. Stay on demand and keep the freedom. The case is played out in the decision "Three years for a bigger discount".
