---
title: After a break-in, the newest backup may be the worst one to restore
summary: Recover from an attacker by containing first, rebuilding into a clean place and checking what you bring back.
level: expert
minutes: 11
verified: 2026-12-31
terms: [ransomware, cyber recovery, clean room, isolated recovery environment, dwell time, golden image]
models: [blast-radius, undo-first]
check:
  - q: Encryption struck last night. A snapshot from yesterday restores in 40 minutes. Why is restoring it onto the same network risky?
    options: ["Snapshots are slower than file backups", "The intruder may have been inside for days, and can still get in", "Snapshots cannot hold databases", "The restore would overwrite the logs"]
    answer: 1
    why: The image can carry the intruder's tools or accounts, and the way in is still open.
  - q: What is a clean room in recovery?
    options: ["A dust free hall with filtered air", "A separate place to restore and inspect", "A backup that has passed a virus scan", "A laptop set aside for the incident lead"]
    answer: 1
    why: It has its own network and identities, so what you restore cannot reach production, and production's intruder cannot reach it.
  - q: An attacker offers a decryption key for payment. Which statement is supported by UK guidance?
    options: ["Payment guarantees the data is returned", "Payment removes the duty to notify", "Payment does not guarantee access, and restoring can still be faster", "Payment is always unlawful"]
    answer: 2
    why: The NCSC guidance says a key does not guarantee access or a quick return, and legality depends on sanctions and local law.
sources:
  - title: "CISA: StopRansomware Guide"
    url: https://www.cisa.gov/stopransomware/ransomware-guide
    note: Isolate, use out-of-band communication, rebuild on a clean network and avoid reinfection
  - title: "Google Cloud: M-Trends 2026"
    url: https://cloud.google.com/blog/topics/threat-intelligence/m-trends-2026
    note: Median dwell time of 14 days and attacks on backups, identity and virtualisation management
  - title: "NCSC: Guidance for organisations considering payment in ransomware incidents"
    url: https://www.ncsc.gov.uk/guidance/organisations-considering-payment-in-ransomware-incidents
    note: No guarantee, legal considerations, recording decisions offline
  - title: "OFAC: Updated advisory on sanctions risks of ransomware payments"
    url: https://ofac.treasury.gov/media/912981/download
    note: US sanctions risk in paying or facilitating payment
  - title: "PwC: Conti cyber attack on the HSE, post incident review"
    url: https://about.hse.ie/api/v2/download-file/file_based_publications/conti_cyber_attack_on_the_hse_full_report.pdf
    note: Four months to recover nearly all applications, even with a decryption key
---
Ordinary disaster recovery assumes the cause is over. A fire is out. A bad release is known. With an intruder you cannot assume it: they may still be inside, watching, and your freshest copy may hold their work.

Speed without containment buys you a second incident.

```predict
q: Ireland's health service was given a working decryption key about a week after its 2021 attack. When had it recovered all servers and nearly all of 1,087 applications?
options: ["The same week", "Within a month", "About four months after the attack"]
answer: 2
why: The review gives 21 September for all servers and 1,075 applications, after an attack on 14 May. It says recovery would likely have taken considerably longer without the key.
```

## How it differs

| Disaster recovery | Recovery from an attacker |
| --- | --- |
| The cause has stopped | The cause may be active |
| Latest copy is best | Latest copy may be poisoned |
| The second site is a refuge | It may share identities and network |
| Led by operations | Operations, security, legal and leadership together |
| Hours or days | Weeks or months |

Attackers aim at recovery itself. Mandiant's M-Trends 2026 reports ransomware groups targeting backup systems, identity services and virtualisation management. It puts median dwell time, how long an intruder was inside before detection, at 14 days in 2025. A median means half were longer.

## The order of work

1. **Contain.** Isolate affected systems. Talk by phone or another channel the intruder cannot read.
2. **Preserve.** Keep images and logs before you wipe. You will need to know how they got in.
3. **Find the window.** Choose a recovery point before the earliest known activity. Expect investigators to move it earlier.
4. **Build clean.** A separate account or network with its own identities, built from code and known images. This is the clean room.
5. **Restore data, not machines.** Bring data into freshly built systems. A whole-machine image brings back whatever was on the machine.
6. **Check what you restored.** Administrator accounts, scheduled jobs, startup entries, database triggers, application grants.
7. **Rotate every credential.**
8. **Reconnect in stages,** by priority, and watch.

A small team can build a basic clean room: an empty cloud account that production cannot sign in to, and the code to fill it.

You never know for certain that a backup is clean. Each step lowers the chance that it is not.

## Payment and the clocks

That decision belongs to leadership with legal advice. The engineering facts are worth stating: UK guidance says payment does not guarantee access, a key can be slow to apply across a large network, and restoring from backups may be quicker. Payment can breach sanctions law. It also does not remove reporting duties.

Those duties start early. Put the deadlines, the insurer's notice number and the regulator's address in [the plan](/learn/recovery/a-plan-on-one-page), and record decisions somewhere the attacker cannot see.

The choice is worked through in [restore now, or look first](/incidents/restore-now-or-look-first).

```size
small: Know who you would call. Keep one copy no login of yours can delete. After a break-in, rebuild from the repository into a new account and restore data only.
medium: A tested rebuild into an empty account, an outside incident response firm agreed in advance, and a written recovery-point method.
large: A standing isolated recovery environment, backups outside the production identity system, and exercises that start from "identity is compromised".
```

## Where it still bites

The intruder's change may be in the data: a new admin row, an altered bank detail. Scanning files will not find it. Business owners have to check that the numbers make sense. And people tire. A response measured in months needs shifts and a rule for stopping.

## When to ignore this

A deleted table or a dead disk is not an attack. Do not spend days in a clean room for it. But if you cannot explain how something was destroyed, treat it as an attack until you can.
