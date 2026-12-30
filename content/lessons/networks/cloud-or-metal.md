---
title: Your own hardware wins on steady load, and only after you pay your own people
summary: Put machines, storage, traffic and labour in one model, find which input flips the answer, and read the famous cases for what they are.
level: design
minutes: 12
verified: 2026-12-31
terms: [repatriation, cloud exit, total cost of ownership, colocation, egress, utilisation]
models: [numbers-before-opinions, one-way-door, smallest-version]
check:
  - q: A workload idles at 10% of its peak for most of the day. Why does that favour the cloud?
    options: ["Cloud machines are faster per core", "Owned machines are paid for at peak size", "Traffic out of a cloud is free at night", "Owned hardware fails more when it is idle"]
    answer: 1
    why: Hardware you rent by the month or own is sized for the peak. If the peak is ten times the average, most of it waits.
  - q: A model shows owning saves $1,500 a month before labour. Running it takes 40 extra hours a month at $60. What is the result?
    options: ["Saves $1,500", "Loses about $900 a month", "Saves about $900", "Breaks even"]
    answer: 1
    why: 40 x $60 is $2,400, which exceeds the saving by $900.
  - q: A company reports saving millions by leaving the cloud. What should you check before applying it to yourself?
    options: ["Which cloud provider they used before", "Their workload, team and what was counted", "The brand and model of their servers", "How many regions they served from"]
    answer: 1
    why: A saving belongs to a workload and a team. A steady, storage-heavy service with experienced staff is a different question from a spiky product with none.
sources:
  - title: "DHH: Our cloud-exit savings will now top ten million over five years"
    url: https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-ten-million-over-five-years-c7d9b5bd
    note: 37signals' own figures and projections, October 2024
  - title: "37signals Dev: Moving mountains of data off S3"
    url: https://dev.37signals.com/moving-mountains-of-data-off-s3/
    note: About 5 PB of unique data and 5 billion objects moved
  - title: "Dropbox registration statement (Form S-1), 2018"
    url: https://www.sec.gov/Archives/edgar/data/1467623/000119312518055809/d451946ds1.htm
    note: Infrastructure costs down $39.5 million in 2016 and $35.1 million in 2017
  - title: "Customer.io: We left bare metal for the cloud"
    url: https://alphacolin.com/we-left-bare-metal-for-the-cloud/
    note: A move the other way, completed in 2017
  - title: "Neon: The night we moved our CI"
    url: https://neon.com/blog/the-night-we-moved-our-ci
    note: A move from Hetzner to AWS and what the bill did
  - title: "Stack Overflow: The great unracking"
    url: https://stackoverflow.blog/2025/12/24/the-great-unracking-saying-goodbye-to-the-servers-at-our-physical-datacenter/
    note: Why it left its data centres in 2025
  - title: "AWS: EC2 on-demand pricing"
    url: https://aws.amazon.com/ec2/pricing/on-demand/
    note: m7g, m7i and m7a list prices in us-east-1, and internet data transfer
  - title: "Hetzner: AX102 dedicated server"
    url: https://www.hetzner.com/dedicated-rootserver/ax102/
    note: EUR 259 a month and EUR 129 setup for 16 cores, excluding VAT
---
Both camps are right about some workload. The argument ends faster if you write one model with your numbers in it and see which number decides.

```predict
q: A product uses 64 cores on average with peaks at 128, stores 20 TB and sends 10 TB a month. Running your own takes 30 extra hours a month at $60. Which is cheapest?
options: ["The cloud", "Rented dedicated servers", "Your own servers in a data centre"]
answer: 1
why: In the model below, renting comes to about $33,200 a year, owning to $44,700 and cloud to $63,300. Owning carries a rack and twice the labour charge of renting.
```

## The model

This is the one in [the cost lab](/labs/cloud-or-metal). The prices are round assumptions for late 2026, per year.

| Line | Cloud | Rented | Owned, colocated |
|---|---|---|---|
| Cores bought | average / 60% | peak + 25% | peak + 25% |
| Per core | $440 | $110 | $45 |
| Per TB stored | $280 | $60, twice | $35, twice |
| Per TB sent | $90 | $2 | $4 |
| Fixed | none | none | $14,000 rack and network |
| Your extra hours | none | 60% of them | all of them |

For the case above, the peak is 128 cores, so rented and owned buy 160.

| | Machines | Storage | Traffic | People | Total |
|---|---|---|---|---|---|
| Cloud | $46,930 | $5,600 | $10,800 | $0 | **$63,330** |
| Rented | $17,600 | $2,400 | $240 | $12,960 | **$33,200** |
| Owned | $21,200 | $1,400 | $480 | $21,600 | **$44,680** |

Shrink it to 8 cores, 1 TB and half a TB of traffic, with the same hours, and cloud costs $6,687, rented $15,292 and owned $36,594. The labour is larger than the whole cloud bill.

## Check the prices before you believe the totals

A model is only its inputs. At the end of 2026, AWS lists about $360 to $510 per vCPU per year on demand for 16-vCPU m7g, m7i and m7a machines in us-east-1, so $440 is the middle of that range. A one-year commitment or an ARM machine brings it down.

The rented figure counts threads, as cloud vCPUs do. Hetzner's AX102 at €259 a month is €97 per thread a year, or €194 per physical core. If your work cannot use the second thread of a core, double the rented machines line. In the first case that adds $17,600, and owning becomes the cheapest.

Also missing from all three: migration, a managed database you would now run yourself, lead time, and being wrong about growth.

## Which input flips it

- **Utilisation.** Spiky load favours what can shrink.
- **Labour.** Set the hours to zero and owned gets much cheaper. Nobody's hours are zero.
- **Traffic and storage.** Heavy download or media workloads move fastest toward hardware.
- **Scale.** The rack fee and the on-call rota are nearly fixed. Twice the machines barely changes them.

Compare against cloud **with** your commitment discounts, and against hardware **with** people and spares.

## The cases, with their scope

**37signals** reports its cloud bill fell from a $3.2 million yearly rate to $1.3 million, which was storage in S3, after moving compute to about $700,000 of Dell servers in racks it already had. It projected more than $10 million saved over five years and said the team stayed the same size. These are its own figures. In the S3 move that followed, it copied about 5 PB of unique data.

**Dropbox** built its own storage for the vast majority of user data. Its filing for going public attributes infrastructure cost decreases of $39.5 million in 2016 and $35.1 million in 2017 to that work. It stores files at a scale where custom hardware and software pay back.

**Customer.io** went the other way. It ran up to 150 servers at OVH, peaking at $40,000 a month, and completed a move to Google Cloud in 2017. It blames fragile architecture as well as hardware trouble, and it took 18 months of rebuilding.

**Neon** moved its CI from Hetzner to AWS. Monthly cost went from about $30,000 to about $150,000, then near $400,000, then about $100,000 after work. It had also added builds and tests, and lost warm local caches.

**Stack Overflow**, long the example of running your own, left for the cloud in 2025 when its data centre vendor was closing the site and the move was already planned.

```size
small: Cloud or one rented box. Spend the saved hours on the product.
medium: Model it yearly. Renting often wins for steady web load, if someone likes running machines.
large: Price all three per workload. A common answer is a steady base on rented or owned hardware and the spiky or specialised parts in the cloud.
```

## Where it still bites

Leaving takes months of double running. Put that in year one.

Hardware prices moved sharply in 2026, and a model from two years ago is wrong in both directions.

## When to ignore the model

If a law or a customer requires physical control, or the thing you need only exists as a cloud service, the money is not what decides. Keep the exit open anyway: standard protocols, data you can export and infrastructure in code.
