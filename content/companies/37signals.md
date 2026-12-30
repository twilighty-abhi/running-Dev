---
title: "37signals: leaving the cloud paid off because the load was steady and the operators were already there"
summary: The published figures for the Basecamp and HEY move to owned hardware, what had to be true for it to work, and how to do the sum for yourself.
order: 12
verified: 2026-12-31
sources:
  - title: "37signals Dev: Moving mountains of data off S3 (January 2026)"
    url: https://dev.37signals.com/moving-mountains-of-data-off-s3/
    note: The storage move, told by the programmer who ran it
  - title: "37signals: Leaving the cloud"
    url: https://basecamp.com/cloud-exit
    note: The overview, seven applications, savings estimate
  - title: "David Heinemeier Hansson: The big cloud exit FAQ (December 2023)"
    url: https://world.hey.com/dhh/the-big-cloud-exit-faq-20274010
    note: Server spend, the unchanged operations team, Deft, when cloud fits
  - title: "David Heinemeier Hansson: Keeping the lights on while leaving the cloud (January 2024)"
    url: https://world.hey.com/dhh/keeping-the-lights-on-while-leaving-the-cloud-be7c2d67
    note: The stack and 2023 uptime
  - title: "David Heinemeier Hansson: Savings will now top ten million over five years (October 2024)"
    url: https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-ten-million-over-five-years-c7d9b5bd
    note: The bill before and after, the storage plan, caveats
  - title: "Kamal"
    url: https://kamal-deploy.org/
    note: The deployment tool that came out of the move
---

37signals, the company behind Basecamp and HEY, published what its cloud cost and what replacing it cost. The figures made it a rallying point. The conditions behind them get quoted less often.

## What they built

Their own servers in data centres, running Linux virtual machines, Docker, MySQL, Redis and Elasticsearch behind load balancers. Seven applications moved off the cloud in 2023.

The server money was recovered within 2023, by his account. Storage was the larger remaining cost: almost 10 petabytes in AWS S3, held there by a four year contract signed in 2021, which is why the exit came in two stages.

The published numbers, as David Heinemeier Hansson of 37signals gave them:

| Item | Figure |
|---|---|
| Cloud bill before | $3.2 million a year |
| New Dell servers | about $600,000 to $700,000 across the two accounts |
| Bill by late 2024 | $1.3 million a year, all of it object storage |
| Five year saving, as estimated in October 2024 | well over $10 million |

The last line was a forecast, because the storage move was still ahead. In January 2026 they described how it went: about five petabytes of unique data and five billion objects copied out of S3, inside a 90 day window agreed with AWS, with no downtime by their account. We found no published figure for what the finished move saved.

## From commit to production

They wrote [Kamal](https://kamal-deploy.org/), which deploys containers to plain Linux servers over SSH, with rolling restarts and no Kubernetes. You give it a list of addresses and it sets up Docker and ships.

## Who runs it

The same operations team as before the move, and it did not grow. That sentence carries most of the story: these people already ran the databases and the applications. A service provider, Deft, unpacks, racks and connects the hardware, so the team rarely visits the buildings.

## When it breaks

For 2023, the year of the move, the company reported at least 99.99% uptime for every major application. That is one good year, self reported. It is not evidence about how owned hardware behaves over a decade, or about losing a site. Whatever you own, you have to plan for a failed disk, a failed switch and a failed building. See [HA with two sites](/learn/networks/ha-with-two-sites).

Hansson adds cautions of his own: the comparison is not exactly like for like, some of the saving came from fitting new machines into racks and power they already had, and someone still has to run it all.

## What you can copy

- **Do the sum with your own bill.** Take a year of cloud spend for steady workloads. Against it put hardware over five years, rack space, power, network, spares, remote hands and staff time. [Cloud or metal](/labs/cloud-or-metal) does the arithmetic.
- **Look at your shape.** Hansson's own advice: if you regularly face spikes of 5 to 10 times baseline, the cloud fits. A mix is possible, own the baseline and rent the spike.
- **Try Kamal on one server** if Kubernetes is more than you need. It also works on rented machines and cloud instances.
- **Move in steps**, least critical application first, with a way back.

## What you should not

Do not leave the cloud to save money if the bill is small. At $2,000 a month the whole year is $24,000, which is less than the time of the person who would have to learn hardware. Spend an afternoon on [the waste sweep](/learn/cost/the-waste-sweep) first.

Do not do it if nobody on the team has run a database without a managed service. The saving disappears in the first bad restore.

Do not forget the commitments you already signed. A reserved or contracted cloud discount sets the earliest date on which a move can save anything, so put that date in the sum. See [commitments](/learn/cost/commitments).

Do not treat this as a rule in either direction. It is one company with steady load, mature operators and large storage. Netflix went the other way for reasons that were also sound.
