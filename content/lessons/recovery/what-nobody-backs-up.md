---
title: The things you cannot rebuild are rarely in the database backup
summary: Find the data and settings outside your database that a recovery needs, and give each one a copy and an owner.
level: operate
minutes: 9
verified: 2026-12-31
terms: [saas backup, dns zone, terraform state, identity provider, runbook, export]
models: [follow-one-request, chestertons-fence]
check:
  - q: Your repositories are mirrored to a second host every hour. The first host deletes your organisation. What is still missing?
    options: ["The history of commits on each branch", "The branches and tags of each repository", "Issues, review discussion and permissions", "The contents of the files at each commit"]
    answer: 2
    why: A mirror clone carries Git data. What lives in the hosting product needs its own export or its own description in code.
  - q: Your identity provider offers automatic failover to another region. An admin script deletes 200 users. What does failover do?
    options: ["Restores the users from the other region", "Nothing useful, since the deletion is replicated", "Blocks the script", "Rolls back the last hour"]
    answer: 1
    why: Vendor availability protects against the vendor's hardware. A change you asked for is applied everywhere.
  - q: Which of these is most likely to be lost without anyone noticing until a recovery?
    options: ["The main orders table", "The application's container image", "A scheduled job configured by hand in a console", "The source code of the web app"]
    answer: 2
    why: Nothing builds it, nothing reviews it and no backup covers it. Its absence shows only when its effect is missed.
sources:
  - title: "GitHub Docs: Backing up a repository"
    url: https://docs.github.com/en/repositories/archiving-a-github-repository/backing-up-a-repository
    note: What mirror clones and migration archives contain, and their limits
  - title: "Microsoft Learn: Entra Backup and Recovery overview"
    url: https://learn.microsoft.com/en-us/entra/backup/overview
    note: Daily backups, retention, and no recovery of hard-deleted objects
  - title: "The Asia Business Daily: Audit findings on the Daejeon data centre fire"
    url: https://view.asiae.co.kr/en/article/2026090710145353550
    note: Press report of the audit, including backups kept beside the originals and losses of files in G-Drive
  - title: "Atlassian: Post incident review on the April 2022 outage"
    url: https://www.atlassian.com/blog/atlassian-engineering/post-incident-review-april-2022-outage
    note: Customer contact details deleted with the sites
  - title: "PwC: Conti cyber attack on the HSE, post incident review"
    url: https://about.hse.ie/api/v2/download-file/file_based_publications/conti_cyber_attack_on_the_hse_full_report.pdf
    note: No offline copies of key IT and security documents
---
Ask a team what they back up and they say "the database". Ask what they need in order to run it again and the list is twice as long as the backup.

The gap is made of things that are small, set up once, changed by hand and owned by nobody.

```predict
q: After Atlassian's April 2022 script deleted the sites of 775 customers, why could some of them not report it normally?
options: ["The status page was down too", "Their contact details were deleted", "Support was closed for the holiday", "Their passwords had all expired"]
answer: 1
why: Atlassian's review says some customer contact information was deleted, so customers could not file tickets as usual and the company had no immediate access to key contacts.
```

## Walk the recovery, not the architecture diagram

Imagine an empty account and ask what each step needs. This is what usually turns up.

| Thing | How it goes missing | Minimum action |
| --- | --- | --- |
| Domain and DNS zone | Console edits, expired card | Zone file in Git, auto-renew, registrar lock, a second admin |
| Identity provider | A bad script, a locked tenant | Users, groups and app settings as code where possible, plus an export |
| Infrastructure state | Deleted with the bucket | Versioned, in another account |
| Secrets and keys | Held only in the lost vault | Sealed offline copy of what starts the vault |
| Code host | Only Git was mirrored | Scheduled export of issues and settings |
| CI and runners | Configured in a web page | Pipelines in files, and a written manual build path |
| Images and packages | Upstream removes a version | Your own registry, replicated |
| Dashboards, alerts, runbooks | Stored in the system that is down | As code, plus a copy outside |
| SaaS records | Assumed to be the vendor's job | Scheduled export you have opened and read |
| Contacts, contracts, licence keys | In one person's inbox | In the offline recovery pack |

## The vendor's redundancy is not your backup

A SaaS vendor protects its service. Your mistakes and your intruder's actions are, to that service, valid requests.

Read what each one can restore, and how far back. As of December 2026, Microsoft's Entra Backup and Recovery takes a daily copy of supported directory objects, keeps up to 7 days on the standard plan, and does not recover hard-deleted objects. A change you find in the third week is past it.

GitHub's documentation is as plain. A mirror clone holds the Git history. Migration archives leave out some data, such as large file storage objects, discussions and packages, and there is no supported way to restore them into GitHub.

## Exclusions are where data dies

"Too big to back up" and "it is only shared files" are decisions, usually unwritten ones. In Korea, a fire at the government's Daejeon data centre in September 2025 stopped 709 systems. Press reports of the later audit say 237 of 690 backup storage units were in the same rooms as the originals, and put a large share of the assessed damage on lost work files, such as those in a government file store called G-Drive.

Keep the exclusions in one list, with a name and a date beside each.

## The cheapest check you can run

Export what you can into a repository nightly, and fail loudly when an export is empty.

```bash
#!/usr/bin/env bash
set -euo pipefail
out=export/$(date +%F)
mkdir -p "$out"
dig @"$PRIMARY_NS" example.com AXFR > "$out/zone.txt"
git clone --mirror git@github.com:acme/shop.git "$out/shop.git"
grep -qE '\sSOA\s' "$out/zone.txt"
```

The zone transfer works only where your DNS server allows it to your host. With a hosted DNS provider, use its export API instead. The last line matters: a refused transfer still writes a file.

```size
small: An export folder with your DNS records, recovery codes stored offline, and a list of every SaaS you would miss. One afternoon.
medium: Nightly exports to the backup account, identity and DNS in code, and an owner per row of the table.
large: A register of systems with their backup method, checked automatically, so that a new data store without one fails review.
```

## Where it still bites

An export you have never imported is a hope. Formats lose links, permissions and history. Try loading one into an empty trial account once. Paper matters too: the HSE kept no offline copies of key IT and security documents, such as network diagrams, and felt it during the response.

## When to skip it

Skip what you could recreate from memory in less time than maintaining its export, such as a test dashboard. Write down that you skipped it.
