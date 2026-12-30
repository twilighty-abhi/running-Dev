---
title: If you cannot rotate everything, a breach has no end date
summary: Keep the inventory, order and tooling to replace every credential when you cannot tell which ones leaked.
level: expert
minutes: 11
verified: 2026-12-31
terms: [credential inventory, mass rotation, key rotation, session revocation, persistence]
models: [one-way-door, static-stability]
check:
  - q: An attacker may hold two of your tokens, one of which can create others. You revoke the weaker one today and the stronger one next week. What is the risk?
    options: ["Nothing, as long as both are revoked in the end", "The remaining token can read or create the new ones", "The weaker token gains the stronger one's rights", "The audit log stops recording until both are gone"]
    answer: 1
    why: A rotation that leaves one powerful credential alive hands the new secrets to the same person. Revoke the powerful ones together and first.
  - q: After a vendor breach, a service token looks unused. What do you do?
    options: ["Leave it, unused tokens are harmless", "Rename it", "Check the logs for its use, and revoke it anyway", "Lower its rate limit"]
    answer: 2
    why: Cloudflare was entered through credentials believed unused. If nothing needs it, revoking costs nothing.
  - q: Why should a signing key have an alert on its age?
    options: ["Old keys are slower", "Certificates cannot be old", "To save money", "So that a paused or failed rotation is noticed"]
    answer: 3
    why: Rotation that depends on someone remembering stops quietly, and the key stays valid for years.
sources:
  - title: "Cloudflare: Thanksgiving 2023 security incident"
    url: https://blog.cloudflare.com/thanksgiving-2023-security-incident
    note: More than 5,000 production credentials rotated; four missed ones were the way in
  - title: "Aqua: Trivy supply chain attack, what you need to know"
    url: https://github.com/aquasecurity/trivy/discussions/10462
    note: Rotation was too slow and complex, and another account remained
  - title: "Trivy advisory GHSA-69fq-xp46-6x23"
    url: https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23
    note: Rotation was not atomic
  - title: "CircleCI: January 4, 2023 incident report"
    url: https://circleci.com/blog/jan-4-2023-incident-report
    note: A stolen session, customer secrets taken and everyone asked to rotate
  - title: "CSRB: Review of the Summer 2023 Microsoft Exchange Online Intrusion"
    url: https://www.cisa.gov/sites/default/files/2025-03/CSRBReviewOfTheSummer2023MEOIntrusion508.pdf
    note: A 2016 signing key, manual rotation stopped in 2021 and no age alert
  - title: "NIST SP 800-61 Rev. 3: Incident Response Recommendations"
    url: https://csrc.nist.gov/pubs/sp/800/61/r3/final
    note: Current incident response guidance, as a CSF 2.0 profile
  - title: "AWS IAM: Disabling permissions for temporary security credentials"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_disable-perms.html
    note: Revoking live sessions as well as keys
---
One leaked key is a task. A compromised CI system, vendor or laptop is different: you do not know what was read, so everything it could reach is suspect.

Organisations that have never practised this find out, during the incident, that nobody knows how many credentials there are.

```predict
q: A company rotated more than 5,000 credentials after a vendor breach. How many missed ones were enough for the attacker to get back in?
options: ["Hundreds", "About fifty", "A handful"]
answer: 2
why: Cloudflare reports one service token and three service accounts, thought to be unused. Coverage is what counts, not volume.
```

## Three public lessons

**Completeness.** Cloudflare's four missed credentials came from the October 2023 Okta breach. In November they gave access to its wiki, bug database and source repositories. Cloudflare then rotated every production credential and reimaged its machines, and reports that hardware keys and access controls had kept the attacker from going further.

**Speed, all at once.** Aqua rotated after a first intrusion into Trivy's repositories in early 2026. Its advisory says the rotation was not atomic: with a token still valid, the attacker could have taken the new secrets as they appeared. Aqua also says highly privileged service accounts were shared across the organisation, and that its complexity made rotation too long to work.

**Automation.** The US Cyber Safety Review Board found that the Microsoft signing key used by the Storm-0558 attackers in 2023 had been issued in 2016. Manual rotation of those keys had been stopped in 2021 after an outage, and nothing alerted on their age.

## The inventory

One row for each credential: what it opens, its owner, where it is used, how to replace it, whether two can be valid at once, and when it was last used. Include the things people forget: deploy keys, webhooks, OAuth grants to third-party apps, CI variables, signing keys, database users, and tokens that can create other tokens.

## The arithmetic

Suppose 300 credentials at 20 minutes each. That is 100 hours. Five people make it 20 hours, if nothing depends on anything, which is never true. If 250 rotate by script in a minute each and 50 need a person, it is about 4 hours of script and 17 hours of people, or a bit over three hours for five.

The lesson is in the second sum: the manual tail sets the time.

## The order

1. **Preserve logs.** Retention may be short.
2. **Close the way in,** and treat the infected machine as hostile.
3. **Revoke the powerful ones together:** identity provider, cloud administrators, source control, CI, secret store.
4. **End sessions and grants,** not only passwords and keys. A stolen session cookie passes MFA, which is how CircleCI's production was reached in December 2022.
5. **Work down the list,** then prove each old credential fails.
6. **Look for what was added:** users, keys, apps, webhooks, runners, workflows.
7. **Rebuild** affected machines instead of cleaning them.

If the intruder is active, you may accept an outage to cut them off. Decide in advance who can make that call, as in [a plan on one page](/learn/recovery/a-plan-on-one-page).

```size
small: A list of every credential and where it is used. Try rotating the most powerful one once.
medium: Owners and scripted rotation for the common types, and a yearly exercise that starts with "CI is compromised".
large: Automated rotation with age alerts, one-action session revocation by identity, and a tested bulk order that handles dependencies.
```

## Where it still bites

Your vendors hold your secrets. When CircleCI was breached, its customers had a rotation project they had not scheduled. Keep a list of which third parties hold which credentials.

Rotation can cause the outage. A credential baked into a device, a partner's system or an old batch job may take weeks to change.

## When to skip it

A single leaked token with narrow rights and clear logs does not call for replacing everything. Scope first. Go wide when you cannot bound what was read.
