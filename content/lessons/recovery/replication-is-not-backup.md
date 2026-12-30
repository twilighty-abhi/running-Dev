---
title: A replica copies your mistake faster than you can stop it
summary: Sort your protections into availability, backup, disaster recovery and continuity, and find the threat that none of them covers.
level: design
minutes: 9
verified: 2026-12-31
terms: [ha, high availability, disaster recovery, business continuity, replica, threat]
models: [replication-is-not-backup, blast-radius]
check:
  - q: A service runs in three zones with a synchronous standby. A release writes wrong prices for two hours. Which protection helps?
    options: ["Failing over to the standby", "Adding a fourth zone", "A copy from before the release, restored or compared", "A load balancer with health checks"]
    answer: 2
    why: Every live copy holds the wrong prices. Only a copy from an earlier time shows what they should be.
  - q: Your database backups sit in the same cloud account as production. Which disaster do they fail to survive?
    options: ["A failed disk", "A stolen administrator credential", "A dropped table", "A crashed server process"]
    answer: 1
    why: Whoever controls the account can delete the data and the backups together.
  - q: The office network and every system are down for a week, and staff take orders on paper. Which discipline planned that?
    options: ["High availability", "Backup", "Disaster recovery", "Business continuity"]
    answer: 3
    why: Disaster recovery brings the systems back. Continuity is how the organisation keeps working while it waits.
sources:
  - title: "British Library: Learning lessons from the cyber-attack"
    url: https://www.bl.uk/home/british-library-cyber-incident-review-8-march-2024.pdf
    note: Secure copies of collections, but no infrastructure to restore them on
  - title: "Google Cloud: Details of the incident affecting UniSuper"
    url: https://cloud.google.com/blog/products/infrastructure/details-of-google-cloud-gcve-incident
    note: A private cloud across two zones deleted, and backups in the same region that survived
  - title: "PCWorld: Code Spaces put out of business"
    url: https://www.pcworld.com/article/439918/hacker-puts-full-redundancy-codehosting-firm-out-of-business.html
    note: Data, backups and offsite copies deleted from one control panel
  - title: "AWS: Disaster recovery options in the cloud"
    url: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
    note: Replication does not protect against corruption without versioned or point-in-time copies
---
"We have replicas" is the most expensive sentence in operations. A replica holds a copy of now. When the damage is in the data, now is the thing you want to get away from.

Four different jobs hide under the word "recovery". Teams buy the first one, which they see working every week, and believe they have bought the other three.

```predict
q: In May 2024 Google Cloud deleted one of UniSuper's private clouds because of a setting left blank. That private cloud spanned two zones. What did the second zone save?
options: ["Everything, after a failover", "The configuration but not the data", "Nothing, because the deletion covered both zones", "The data from the last hour"]
answer: 2
why: A zone protects against a building. A deletion is not a building. Google reports that backups stored in Cloud Storage in the same region were not touched, and with third-party backup software they were instrumental in the restore.
```

## Four jobs

| Job | The question it answers | Typical tool | Does nothing about |
| --- | --- | --- | --- |
| High availability | Can we ride through a broken part without a person? | Replicas, zones, load balancers | Bad data, deletion, account loss |
| Backup | Can we get an earlier copy back? | Snapshots, logs, object lock | Downtime, or having nowhere to restore to |
| Disaster recovery | Can we get the service back after a large loss? | A second site, code, runbooks | Lost offices, people or suppliers |
| Business continuity | Can the organisation keep working meanwhile? | Manual workarounds, spare channels | Nothing alone, since it needs the others |

High availability handles failures you expect several times a year. Disaster recovery handles failures you hope never happen. Backups handle mistakes. Continuity handles the time in between.

A backup is also not a recovery. After its 2023 ransomware attack the British Library reported secure copies of its digital collections, and that it was held back by the lack of viable infrastructure to restore them onto.

## Ask what each threat destroys

Do not ask how likely a disaster is until you have asked what survives it.

| Threat | What it takes | What still helps |
| --- | --- | --- |
| Machine or zone fails | That hardware | Replicas elsewhere |
| Region is unreachable | Everything in it, for hours or for good | A copy and a rebuild path in another region |
| Bug or person deletes data | The data, in every live copy | An earlier copy |
| Stolen administrator key | Whatever that key can reach | A copy it cannot reach |
| Provider closes your account | The account, backups included | A copy outside that provider |

The last two rows share one test. **Name one person, one credential or one provider action that can destroy every copy.** If you can name it, you have one copy, however many places it is stored.

Code Spaces, a code hosting company, failed that test in 2014. An attacker who got into its cloud control panel deleted machines, snapshots and storage, including, in the company's words, most of its backups and offsite backups. It stopped trading.

## One minute of arithmetic

Suppose Tiffin, our lunch delivery app, runs three database replicas and takes a dump every night at 02:00. A faulty script empties the orders table at 13:00.

- All three replicas are empty within seconds.
- The dump restores the table as it was at 02:00.
- Eleven hours of orders, including the whole lunch rush, exist nowhere in the database.

With continuous log archiving you could return to 12:59 instead. [A backup is a restore you have done](/learn/databases/backups-you-have-restored) shows how.

```size
small: Managed database with point-in-time recovery, plus a nightly copy under a different login, ideally with a different provider. Skip the second zone before you skip that copy.
medium: Replicas across zones for availability, and separately an immutable copy in a second account. Write one line per threat saying which copy survives it.
large: The same table per service, with an owner for each row and a date on which each was last tried.
```

## Where it still bites

Replication can be delayed on purpose, so that a standby runs an hour behind. That helps if you notice in time, and not if you notice tomorrow. It is one more copy inside the same account.

Snapshots sit in an awkward middle. They are copies of then, yet in most setups the same credential that runs production can delete them.

## When to skip this

If losing all the data would cost you an afternoon, such as a demo or a cache you can regenerate, take no backups and say so. Spend the effort on the system whose loss would end the business, and [work out what that loss costs](/learn/recovery/what-the-business-can-lose).
