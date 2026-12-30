---
title: Good evidence is a by-product of how you already ship
summary: Turn reviews, deploy logs and policies into audit evidence, without mistaking the audit for security.
level: design
minutes: 9
verified: 2026-12-31
applies: PCI DSS 4.0.1, EU Cyber Resilience Act reporting from September 2026
terms: [SOC 2, ISO 27001, PCI DSS, audit evidence, control, Cyber Resilience Act]
models: [make-it-visible, chestertons-fence]
check:
  - q: An auditor asks for proof that changes to production are reviewed. Which is the strongest evidence?
    options: ["A written policy that says all changes are reviewed", "A screenshot of the reviews done last week", "An enforced review rule, with the history of merges and deploys", "An email from the team lead confirming the practice"]
    answer: 2
    why: An enforced rule plus its records shows the control worked all period, not on the day someone looked.
  - q: An emergency change bypassed review at night. What keeps the control intact?
    options: ["Removing the log entry for that one deploy", "A rule that no emergency change is ever allowed", "Adding a backdated approval in the morning", "A recorded bypass with a reason and a later review"]
    answer: 3
    why: A control with a visible, reviewed exception path is believable. One that claims never to bend is not.
  - q: A company passes its audit. What does that tell you about an attacker's chances?
    options: ["Little, since an audit samples against chosen criteria", "That the chance of a successful attack is near zero", "That attacks on it are now covered by the auditor", "That no further threat modelling is needed this year"]
    answer: 0
    why: An audit checks that stated controls operated. It does not try every path an attacker would.
sources:
  - title: "AICPA: SOC 2"
    url: https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2
    note: An examination of controls for security, availability, processing integrity, confidentiality or privacy
  - title: "PCI SSC: Payment page security and preventing e-skimming"
    url: https://blog.pcisecuritystandards.org/new-information-supplement-payment-page-security-and-preventing-e-skimming
    note: Requirements 6.4.3 and 11.6.1 of PCI DSS 4.x
  - title: "European Commission: Cyber Resilience Act reporting obligations"
    url: https://digital-strategy.ec.europa.eu/en/policies/cra-reporting
    note: Reporting from 11 September 2026, with 24 and 72 hour deadlines
  - title: "FedRAMP 20x"
    url: https://www.fedramp.gov/20x/
    note: A US programme piloting automation-based validation
  - title: "GitHub documentation: Rules for rulesets"
    url: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
    note: Enforced review and signed commits
---
Teams that treat an audit as a separate project spend a month each year taking screenshots. The work that satisfies an auditor is mostly work a good team does anyway, if it leaves a record.

So design controls that run all year and write their own evidence.

```predict
q: Which is cheaper to show an auditor, for twelve months of changes to production?
options: ["A folder of screenshots collected each quarter", "A query over pull requests and deploy records", "A signed statement from each engineer"]
answer: 1
why: The records already exist and cover every change. Screenshots cover the moments someone remembered to take them.
```

## What the common ones ask of you

| Framework | What it is | What an engineer feels |
| --- | --- | --- |
| SOC 2 | An auditor's report on controls relevant to security, availability, processing integrity, confidentiality or privacy | A Type 2 report covers a period, so controls must work all of it |
| ISO 27001 | A certifiable standard for managing information security | A risk register and named owners for controls |
| PCI DSS | The card industry's standard | Keep card data in as few systems as you can |

PCI DSS 4 also reaches into your front end: requirements 6.4.3 and 11.6.1 cover authorising, checking and watching the scripts on payment pages.

Law is arriving too. Under the EU Cyber Resilience Act, manufacturers of products with digital elements have had to report actively exploited vulnerabilities and severe incidents since 11 September 2026, with an early warning within 24 hours and a fuller notification within 72. Whether it covers you is a question for a lawyer. Whether you could answer within a day is a question for you.

## One control, end to end

Take "changes are reviewed and traceable".

- **Enforce:** the main branch requires a pull request and an approval from someone else. Deploys run only from the pipeline.
- **Record:** the pipeline writes which commit, which [image digest](/learn/safe-delivery/build-once), who approved and when.
- **Except:** an emergency bypass is allowed, alerts the team and needs a review within a day.
- **Show:** a query lists every production deploy in the period and flags any with no approval.

```json title="deploy-record.json"
{ "deployed_at": "2026-11-04T09:12:31Z", "service": "checkout",
  "image": "sha256:4f1c…", "commit": "9b2e1c7",
  "approved_by": "meera", "author": "asha", "run": "8812" }
```

Do the same for access grants that expire, backups that were restored and vulnerabilities closed within your stated time. [Policy as code](/learn/infrastructure/policy-as-code) does the enforcing and its results are the record.

## Write controls you can keep

"All vulnerabilities are fixed in seven days" will fail in the first month. "Known exploited flaws on exposed services within seven days, others by severity, exceptions recorded with an owner and date" can be true. The auditor tests what you wrote, so write what you do.

Some evidence stays human: that training happened, that the risk list was reviewed, that a tabletop exercise ran. Put a date and a person on each.

```size
small: Skip certification until a customer needs it. Turn on review rules, MFA and central logs now, because they are hard to backfill.
medium: Map each control to a system that already records it, and collect monthly by script.
large: Controls as code with continuous checks, a single evidence store that the audited teams cannot edit, and drift alerts in the same queue as other alerts.
```

## Where it still bites

Scope is where cost hides. Every system that touches card or personal data joins it. Separating those few systems early is cheaper than proving controls on all of them.

And a passing report is a sample against chosen criteria. An attacker is not sampling. Keep threat modelling whatever the certificate says.

## When to ignore this

Before you have customers who ask, a compliance programme is a large way to avoid building the product. Do the engineering habits and leave the paperwork. The exception is a regulated business, where the obligation starts on the first day whether or not anyone has asked.
