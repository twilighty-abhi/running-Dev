---
title: A saving that never repays your time is a cost
summary: Compute the payback of a cost change, including upkeep and risk, and say no to the ones that fail.
level: design
minutes: 10
verified: 2026-12-31
terms: [payback period, opportunity cost, upkeep, frugal architecture, premature optimisation, when not to optimise]
models: [numbers-before-opinions, count-the-pagers, smallest-version]
check:
  - q: A change saves $500 a month, takes 10 days at $800 a day, and needs half a day of care each month. When does it pay back?
    options: ["In 16 months", "In 80 months", "In 8 months", "In 2 years"]
    answer: 1
    why: Net saving is 500 - 400 = $100 a month, and 8,000 / 100 = 80 months. The system will change before then.
  - q: The bill is $300 a month and nothing is growing. What is the best use of a day?
    options: ["Rewrite the service to use less memory", "Set an alert, delete obvious leftovers, and work on the product", "Buy a three-year commitment", "Move to another cloud"]
    answer: 1
    why: A whole day of engineering costs more than months of this bill, so only cheap, lasting guards are worth it.
  - q: Which is the strongest sign that cost work has become a priority?
    options: ["A colleague dislikes the provider", "Cost per order rises as orders rise", "A newer instance type was announced", "The bill is higher than last year while traffic doubled"]
    answer: 1
    why: Unit cost should fall with scale. When it rises, growth makes the problem worse. A rising total with rising traffic is expected.
sources:
  - title: "The Frugal Architect: laws of frugal architecture"
    url: https://thefrugalarchitect.com/laws/
    note: Frugality as value for money, cost controls by tier, incremental optimisation
  - title: "Donald Knuth: Structured Programming with go to Statements (1974)"
    url: https://pic.plover.com/knuth-GOTO.pdf
    note: The premature optimisation passage and its second half
  - title: "Buildkite: outage post-mortem for August 22nd"
    url: https://buildkite.com/blog/outage-post-mortem-for-august-22nd
    note: The price of a hurried cost cut
---
Engineers enjoy optimising, and a smaller bill is easy to show. So teams spend two weeks to save the price of a lunch each month, and call it discipline. The discipline is doing the sum first and being willing to stop.

```predict
q: A change saves $400 a month. It takes 10 days of an engineer at $800 a day and half a day each month to keep working. When has it paid for itself?
options: ["After 20 months", "After a year", "Never", "After 2 months"]
answer: 2
why: The upkeep is half a day at $800, which is $400 a month, the whole saving. The $8,000 is never recovered.
```

## The sum

`payback months = one-off cost / (monthly saving - monthly upkeep)`

Suppose the upkeep is the same $400 and the saving is $4,000. Then 8,000 / 3,600 = 2.2 months: do it this week.

Add two things the formula misses. **Risk:** a change to a database or a network carries a chance of an outage, so price an hour of downtime. **Opportunity:** those ten days might ship something customers pay for. A saving is capped at the size of the bill; revenue is not.

A sensible bar, as a starting point to argue with: payback within a few months for tuning, within a year for anything structural. Systems change, and a three-year payback assumes this one will not.

## When it is time

Work on cost when one of these is true:

- Hosting is a large share of what it costs to serve a customer, and margin is under target.
- [Unit cost](/learn/cost/unit-economics) rises as you grow.
- Runway is short.
- One line doubled and nobody can say why.
- A commitment or contract is up for renewal.
- You charge less for something than it costs to run.

If none is true, spend an hour a month looking and no more. For the biggest change of all, leaving the cloud, the [cloud or metal lab](/labs/cloud-or-metal) does the sum with people included.

## Cheap habits to start early

Some things are nearly free on day one and expensive later: separate accounts, tags from infrastructure code, a spending alert, maximums on autoscaling, log retention, expiry on temporary resources, and a counter for the thing you sell. None needs an optimisation project.

## Design so you can turn things down

The Frugal Architect's fifth law asks for tunable parts, sorted into tiers. Essential work gets what it needs. Important work can shrink for a while. Nice-to-have work is cheap and can be switched off. Decide the tiers in calm weather: they are [load shedding](/learn/designing-for-failure/load-shedding) for money, and they make a bad month a setting change instead of a rewrite.

## The cuts that are not savings

Removing the standby, the backups, the audit log or the headroom lowers the bill and moves the cost to a day you cannot choose. Buildkite's hurried database downsize, made as credits ran out, ended in hours of downtime. If someone asks for such a cut, answer with the new recovery time or data loss in plain words, and let them choose it knowingly.

```size
small: Alert, maximums, delete leftovers. A free tier or a flat-price host. Stop there.
medium: A monthly half hour with the bill, the obvious fixes, one commitment on the floor. Projects only with a payback written down.
large: A named owner, unit cost targets, and a steady stream of small fixes. At this size a 5% gain can pay a salary, so compute it and act.
```

## Where it still bites

The sum uses guesses, and both sides get inflated: savings by the person who wants the project, risk by the person who does not. Write them down and check the result three months later. Some work is worth doing with no payback, such as ending an unsupported version, because the other reason is security.

## When to ignore this lesson

If running out of money is the failure, payback over a year is irrelevant and every dollar now counts, though the dangerous cuts stay dangerous. And if you are learning, optimise something for the sake of it, on a system where nothing depends on you.
