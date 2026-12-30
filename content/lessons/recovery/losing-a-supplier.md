---
title: Your supplier's worst day is on your recovery list, whether you wrote it there or not
summary: Plan for account suspension, a vanished SaaS, a provider exit and the absence of a key person.
level: expert
minutes: 10
verified: 2026-12-31
terms: [exit strategy, vendor lock-in, account suspension, escrow, concentration risk, bus factor]
models: [blast-radius, one-way-door]
check:
  - q: Your cloud provider suspends your account by mistake. Which preparation helps most in the first hour?
    options: ["A warm standby inside the same account", "A copy outside it and someone to call", "A second region under the same account", "A larger support plan and nothing else"]
    answer: 1
    why: Regions and standbys sit inside the suspended account. Something outside it, and someone to call, are what remain.
  - q: A SaaS vendor offers to export your data. What makes that an exit plan?
    options: ["The contract mentions export", "You have run the export and loaded it somewhere", "The vendor is large", "The export is free"]
    answer: 1
    why: An untried export may be partial or unreadable. Loading it is the restore test of supplier loss.
  - q: Only one engineer can rebuild the payment service. What is the cheapest useful fix?
    options: ["Hire a second expert at senior level", "A colleague rebuilds from their notes", "Ask them not to travel or take leave", "Rewrite the service to be simpler"]
    answer: 1
    why: Watching a colleague follow the notes exposes what is only in their head, and trains a deputy in the same afternoon.
sources:
  - title: "Railway: Incident report on the May 2026 GCP account outage"
    url: https://blog.railway.com/p/incident-report-may-19-2026-gcp-account-outage
    note: An automated account suspension, about eight hours of outage, and recovery of resources one by one
  - title: "Rackspace Technology: Hosted Exchange environment update"
    url: https://www.rackspace.com/news/rackspace-technology-hosted-exchange-environment-update/
    note: Ransomware on a hosted service and customers helped to move to a new environment
  - title: "EUR-Lex: Regulation (EU) 2022/2554, DORA"
    url: https://publications.europa.eu/resource/celex/32022R2554
    note: Article 28 exit strategies for services supporting critical or important functions
  - title: "EUR-Lex: Regulation (EU) 2023/2854, Data Act"
    url: https://publications.europa.eu/resource/celex/32023R2854
    note: Article 29, no switching charges from 12 January 2027
  - title: "PwC: Conti cyber attack on the HSE, post incident review"
    url: https://about.hse.ie/api/v2/download-file/file_based_publications/conti_cyber_attack_on_the_hse_full_report.pdf
    note: Heavy reliance on individuals and staff strain
---
Your disaster plan probably covers your systems failing. It may not cover a company you pay failing you: closing your account, being attacked, retiring the product or going out of business. You cannot fix any of these from your side. You can only have somewhere to go.

```predict
q: In May 2026 Google Cloud suspended Railway's account by an automated mistake. Roughly how long was Railway's outage?
options: ["About 9 minutes", "About an hour", "About 8 hours", "About a week"]
answer: 2
why: Railway reports about eight hours. Getting access back did not bring services back, because disks, instances and networking each needed separate recovery.
```

## Four kinds of loss

**The account.** Suspension, a billing dispute, a compromised login. Everything inside it is unreachable together: regions, standbys and backups. Keep a copy and a rebuild path outside, and write down the account team, the support contract number and who may escalate. Remember that lifting a suspension starts your recovery and does not finish it.

**The SaaS.** It is attacked or withdrawn. When ransomware hit Rackspace's Hosted Exchange in December 2022, the company isolated that environment and turned to helping customers move to a new one. Your plan is your export, plus the place you would load it.

**The platform.** Price, law or policy changes and you must leave over months. In the EU the Data Act bars switching charges from 12 January 2027. That removes a fee, not the work.

**The person.** The only one who knows. Ireland's HSE review found heavy reliance on individuals, and tired ones.

## A card for each supplier that matters

```ini
supplier     = payment processor
breaks       = no new orders can be paid
workaround   = cash on delivery, up to 2 days
our_copy     = daily transaction export, in backup account
alternative  = second processor, contract signed, 2% of traffic
switch_time  = 1 hour (tested 2026-09)
contacts     = in offline pack
```

The line that matters most is `alternative`. Where one exists, send it a little real traffic. A second provider nobody has used is a form to fill in during an emergency.

Ask suppliers where they run. Five vendors in one cloud region are one failure. Ask too how long their own recovery takes and when they last tried it, because their answer is now part of your recovery time. If they will not say, plan as if it is longer than you can wait.

## How far to go

Running everything on two clouds doubles the skills and drills you need, and most teams get most of the benefit more cheaply: backups with another provider, data in open formats, a written rebuild, and the registrar, status page and chat outside your main cloud. Escrow, where a third party releases code if the vendor fails, only helps if you could run what you receive.

For EU financial firms this is law: DORA Article 28 requires exit strategies for services supporting critical or important functions.

```size
small: List the five accounts that would stop you. For each, save recovery codes, a second admin and an export.
medium: A card per critical supplier, one export tested a year, and a second person for every recovery step.
large: Exit plans with timings, concentration mapped to regions, contract terms for export and notice, and supplier failure in exercises.
```

## Where it still bites

Exports rot and contracts renew. Your supplier's suppliers are invisible to you. Identity is the hardest to leave, because everything else trusts it. And an alternative that shares the same underlying provider fails at the same moment.

## When to skip it

Do not plan an exit from a tool you could replace with a spreadsheet for a month. Spend the effort on the ones whose loss stops money or safety.
