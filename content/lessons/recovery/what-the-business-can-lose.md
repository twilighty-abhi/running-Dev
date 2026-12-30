---
title: A recovery target is a price the business has agreed to pay
summary: Run a short impact analysis, turn it into tiers, and find the dependency that quietly breaks your promise.
level: design
minutes: 10
verified: 2026-12-31
terms: [bia, business impact analysis, rto, rpo, mtd, mtpd, wrt, tiering, cost of downtime]
models: [numbers-before-opinions, follow-one-request]
check:
  - q: The business can stand 8 hours without order taking. Noticing and deciding takes 1 hour. Checking and replaying orders after a restore takes 3 hours. How long may the technical restore take?
    options: ["8 hours", "7 hours", "5 hours", "4 hours"]
    answer: 3
    why: 8 minus 1 minus 3 leaves 4. The restore is one part of the outage the customer sees.
  - q: Checkout must be back in one hour. It calls a feature flag service that is allowed a day. What is checkout's real recovery time?
    options: ["One hour, because it has its own target", "Up to a day, unless checkout can run without the flags", "The average of the two", "One hour if the flag service is small"]
    answer: 1
    why: A hard dependency lends its recovery time to everything that needs it. Raise its tier or give checkout a tested fallback.
  - q: An owner says their reporting tool must never be down and must never lose data. What do you do next?
    options: ["Record both targets as zero", "Refuse, since zero is impossible", "Show the price of zero and of an hour, and ask them to choose", "Put it in the lowest tier without telling them"]
    answer: 2
    why: A target with no price is a wish. People choose sensibly once they see what each step costs.
sources:
  - title: "NIST SP 800-34 Rev. 1: Contingency Planning Guide"
    url: https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-34r1.pdf
    note: Business impact analysis, maximum tolerable downtime, RTO, RPO and adding reprocessing time
  - title: "PwC: Conti cyber attack on the HSE, post incident review"
    url: https://about.hse.ie/api/v2/download-file/file_based_publications/conti_cyber_attack_on_the_hse_full_report.pdf
    note: No prioritised list of applications and systems, and time lost gathering basic facts
  - title: "FCA: Operational resilience, insights and observations"
    url: https://www.fca.org.uk/firms/operational-resilience/insights-observations
    note: Important business services and impact tolerances
---
Ask an engineer for a recovery time and you get what the current system can do. Ask a director and you get zero. Neither is a target. A target is what the business will pay to achieve, after seeing what a longer one would cost.

The work that produces it is called a business impact analysis. It sounds like a binder. For a company of fifty it is two or three honest conversations.

```predict
q: A business says it can tolerate 4 hours without taking orders. Your team sets the database restore target at 4 hours. What is wrong?
options: ["Nothing", "The database target should be longer", "Detection, decision, checking and the rest of the stack also spend those 4 hours", "Targets belong to the application, never the database"]
answer: 2
why: Four hours is the whole budget, from the failure to the business working again. The restore gets what is left.
```

## The words, once

- **RPO**, recovery point objective: how much recent data you may lose, measured in time.
- **RTO**, recovery time objective: how long a system may stay unavailable.
- **MTD**, maximum tolerable downtime: the longest outage of a business process the owner will accept. ISO standards say MTPD, maximum tolerable period of disruption.
- **WRT**, work recovery time: after the system is up, the time to check data, replay or re-enter what was lost, and clear the backlog.

NIST's guide says the RTO must normally be shorter than the MTD, partly because reprocessing takes time. Written as a budget:

`time to notice + time to decide + RTO + WRT must fit inside MTD`

## The conversations

1. List business services in the words staff use: "take an order", "pay a kitchen", "dispatch a rider". Not repository names.
2. For each, ask what has happened after 1 hour, 4 hours, a day, three days. Money, legal duty, safety, trust.
3. Ask what people would do by hand, and for how long they could keep doing it.
4. Map each service to its systems, data, outside suppliers and the people who know it.
5. Get one named executive to sign. Targets are a spending decision.

The cost of downtime is a curve. Suppose Tiffin takes $6,000 of orders a day, two thirds of them between 11:00 and 14:00. An hour down at 03:00 costs almost nothing. An hour at lunch costs $4,000 / 3, about $1,300, plus the customers who try a rival and stay. Quote both.

Do not price rare and fatal events by multiplying. A loss that ends the company is not fairly valued at its chance times its size. Cover it, then optimise the rest.

## Tiers, and the trap inside them

Three or four tiers are enough. These numbers are a starting suggestion, not a standard.

| Tier | Meaning | RTO | RPO |
| --- | --- | --- | --- |
| 0 | What everything needs: DNS, identity, network, keys | Shorter than tier 1 | Minutes |
| 1 | Customers or safety hurt now | 1 hour | 5 minutes |
| 2 | The business hurts today | 8 hours | 1 hour |
| 3 | Can wait | Days | 24 hours |

Nobody in the business will ask for DNS, so tier 0 is yours to add.

Then check the dependencies. **Tier inversion** is a tier 1 service that cannot work without a tier 3 one, such as checkout calling a small postcode lookup. Checkout's real target is now the lookup's. Either move the lookup up or give checkout a tested way to work without it. Find these from traces and outbound traffic logs, because diagrams miss them.

Ireland's health service learned the cost of having no list. The review of its 2021 ransomware attack found no prioritised list of applications for recovery, and much time spent during the response gathering basic facts about them.

```size
small: One page. What must not be lost, how long you can be gone, and who says so. An hour of work.
medium: A spreadsheet of services with owner, tier, RTO, RPO, dependencies and manual workaround, reviewed twice a year.
large: A proper impact analysis per business service, dependency data generated from the running system, and targets signed by the person who funds them.
```

## Where it still bites

Every owner calls their system tier 1 until tier 1 has a price. Attach one, such as a warm standby in their budget, and the list shrinks. Targets also drift from reality: a number signed last year says nothing about a database that has tripled. Check it with [restore arithmetic](/learn/recovery/restore-arithmetic).

Some regulators ask a sharper question. The UK's financial regulator has firms set an impact tolerance, the most disruption a business service can bear, and test against it.

## When to ignore this

A product with no paying users needs no analysis. It needs a copy of its data somewhere else. Start the conversations when an outage would make someone outside the team angry.
