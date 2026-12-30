---
title: If the plan does not fit on a page, nobody will read it on the night
summary: Write a one-page recovery plan, give it owners, and find out which rules will ask you to prove it.
level: design
minutes: 11
verified: 2026-12-31
terms: [bcp, drp, rbi, sebi, cert-in, dpdp, dora, nis2, compliance, incident reporting]
models: [make-it-visible, smallest-version]
check:
  - q: Your one-page plan is a file in the company drive. What is the most important change?
    options: ["Add an architecture diagram", "Keep a copy outside your systems", "Extend it to about ten pages", "Rewrite it for the auditors"]
    answer: 1
    why: The day you need it may be the day the drive or the sign-in is gone.
  - q: A company in India notices a reportable cyber incident on Monday at 10:00. Under the CERT-In Directions of 2022, by when must it report?
    options: ["By 16:00 the same day", "By 10:00 on Tuesday", "Within 72 hours", "Once the cause is known"]
    answer: 0
    why: The Directions say within 6 hours of noticing the incident or being told of it. Report what you know and follow up.
  - q: What do most resilience rules ask for that a written plan alone does not give?
    options: ["A second cloud provider on contract", "Dated test results and fixes", "A recovery time objective of zero", "A named and certified vendor product"]
    answer: 1
    why: A plan is a claim. A dated exercise with its gaps closed is the evidence.
sources:
  - title: "RBI: Commercial Banks Cybersecurity, Technology Risk, Resilience and Assurance Framework Directions, 2026"
    url: https://rbi.org.in/scripts/NotificationUser.aspx?Id=13643&Mode=0
    note: Paragraphs 163 to 174 on continuity and DR, paragraph 182 on reporting within six hours
  - title: "SEBI: Master circular chapter on trading software and technology"
    url: https://www.sebi.gov.in/sebi_data/commondocs/dec-2024/RE_Chapter%202%20-%20Trading%20Software%20and%20Technology_p.pdf
    note: Disaster declaration, RTO, RPO and quarterly drills for market infrastructure institutions
  - title: "SEBI circular of 3 December 2026 on BCP and DR of market infrastructure institutions"
    url: https://www.sebi.gov.in/sebi_data/attachdocs/dec-2026/1796295889062.pdf
    note: Disruption based drills, configuration drift checks and their dates
  - title: "SEBI: FAQs on the Cybersecurity and Cyber Resilience Framework"
    url: https://www.sebi.gov.in/sebi_data/faqfiles/jun-2025/1749647139924.pdf
    note: Declaration within 30 minutes, RTO 2 hours and RPO 15 minutes for regulated entities
  - title: "CERT-In Directions of 28 April 2022"
    url: https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf
    note: Six hour reporting and 180 days of logs
  - title: "CERT-In: FAQs on the cyber security directions"
    url: https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf
    note: Logs may be kept outside India if they can be produced in reasonable time
  - title: "RBI: Storage of Payment System Data"
    url: https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11244&Mode=0
    note: Payment system data stored only in India
  - title: "Digital Personal Data Protection Rules, 2025"
    url: https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf
    note: Backups as a safeguard, breach intimation and the eighteen month commencement
  - title: "EUR-Lex: Regulation (EU) 2022/2554, DORA"
    url: https://publications.europa.eu/resource/celex/32022R2554
    note: Articles 11 and 12
  - title: "EUR-Lex: Implementing Regulation (EU) 2024/2690 under NIS2"
    url: https://publications.europa.eu/resource/celex/32024R2690
    note: Annex point 4, contents of continuity and backup plans
  - title: "FCA: Operational resilience, insights and observations"
    url: https://www.fca.org.uk/firms/operational-resilience/insights-observations
    note: Impact tolerances and the 31 March 2025 date
---
A long plan gets written once, approved and filed. The page that gets used says who decides, where the copies are, what comes back first and whom to call. Everything else can hang off it.

```predict
q: A regulator or large customer asks how you know you can recover. Which answer holds up?
options: ["We have a detailed and approved plan", "We run on one of the major clouds", "Here is our last dated drill and its fixes", "We have never had a serious outage"]
answer: 2
why: Plans and providers are claims about the future. A dated result is something that happened.
```

## The page

```ini
MUST NOT LOSE      orders db, customer files, repo, domain, keys
TARGETS            tier 1: RTO 4 h, RPO 15 min. Everything else: 2 days, 24 h
COPIES             PITR in account A (14 d); immutable daily in account B (60 d)
WHO CAN DELETE     account B: nobody before expiry
DECIDES            Priya (deputy: Sam). Restore or fail over after 30 min without an estimate
GET IN             break-glass envelopes: office safe and Sam's home
IF TOOLS ARE DOWN  phone group, printed contacts, status page at another provider
ORDER              DNS, sign-in, secrets, database, app, traffic in steps
OUTSIDE HELP       provider support, insurer, lawyer, incident response firm
REPORT TO          CERT-In within 6 h; others listed with deadlines
BY HAND            phone orders on the printed menu; enter later
LAST DRILL         2026-11-14, took 3 h 10 min. Next: 2027-02
```

The names and values are invented. A runbook hangs off each line of `ORDER`, and each step in it has an expected result, a time and what to do if it fails.

Every line needs an owner. A named executive owns the targets and the money. Each service owner owns their recovery and its tests. A platform team owns tier 0 and the backup system. "Operations owns recovery" fails, because operations cannot decide what the business can lose.

Review it after every drill, incident, reorganisation and new supplier.

## Rules that ask for proof

This is an engineer's map, not legal advice. Which rules bind you depends on what your company is licensed to do, so read the current text with someone qualified.

### India

**CERT-In, for almost any organisation.** The Directions of April 2022 require listed cyber incidents to be reported within 6 hours of noticing them, and ICT logs to be kept for a rolling 180 days within Indian jurisdiction. CERT-In's later FAQ says logs may be stored outside India if you can produce them in reasonable time. Make both part of the runbook.

**RBI, for commercial banks.** The Directions of 31 July 2026 (other regulated entities have their own) require:

- DR drills for critical systems at least half-yearly, with major issues fixed and retested before the next one.
- Drills that switch to the DR site and run on it for at least a full working day.
- Backups restored periodically to check they are usable.
- Minimal RTO approved by the IT strategy committee, near zero RPO for critical systems, and a documented way to reconcile data if RPO is not zero.
- The same configurations and security patches at both sites, and testing that includes critical vendors and partners.
- Cyber incidents reported to RBI within six hours of detection, and CERT-In notified.

Operators of payment systems also have to store payment data only in India, which limits where a DR copy may live.

**SEBI, for market infrastructure institutions** (exchanges, clearing corporations, depositories). Declare a disaster within 30 minutes, restore critical systems from the DR site within 45 minutes of declaring, lose at most 15 minutes of data, and drill quarterly. A circular of 3 December 2026 adds drills that disrupt the primary site and switch during the day, on a non-working day, with at least four hours of market operations, due by 1 March 2027 (depositories are treated differently), and checks for configuration drift between sites, due by 1 June 2027.

**SEBI, for other regulated entities.** The cyber resilience framework's FAQ gives declaration within 30 minutes, RTO of 2 hours and RPO of 15 minutes for critical systems. Check which category you fall in.

**Personal data.** The DPDP Rules, notified in November 2025, name data backups among reasonable safeguards and require a detailed breach report to the Board within 72 hours. These duties start eighteen months after publication, in May 2027.

### Elsewhere

- **EU finance, DORA:** business impact analysis, continuity plans tested at least yearly, restores onto segregated systems, and reconciliation on recovery.
- **EU, NIS2:** for digital providers such as cloud, DNS and managed services, an implementing regulation lists what continuity and backup plans contain, including order of recovery and documented restore tests.
- **UK finance:** identify important business services, set impact tolerances and be able to stay within them, required since 31 March 2025.

```size
small: The page above, on paper and on two phones. One restore a quarter. Know your CERT-In or local reporting duty.
medium: The page, a runbook per tier 1 service, an owner per line, a yearly rebuild and a folder of dated results.
large: Impact analysis, plans per scenario, a programme calendar, supplier testing and board reporting. In regulated firms, map each rule to the evidence that answers it.
```

## Where it still bites

Passing an audit and surviving the night are different tests. A plan written for the auditor lists roles and omits the command you need. Rules also change: check the date on whatever you are reading, including this lesson.

## When to skip most of it

A side project needs four lines: where the copy is, how to restore it, where the recovery codes are, when you last tried. Put them in the README, and a copy of the README outside the repository.
