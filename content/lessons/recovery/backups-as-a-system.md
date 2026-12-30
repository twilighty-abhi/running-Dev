---
title: A backup is safe when your own administrator cannot destroy it
summary: Build backups as a system with separation, immutability, guarded keys and an alarm for silence.
level: operate
minutes: 11
verified: 2026-12-31
terms: [3-2-1, 3-2-1-1-0, immutability, object lock, air gap, kms, backup monitoring, restore testing]
models: [make-it-visible, replication-is-not-backup]
check:
  - q: Backups go to a second account, but the production admin role can assume the backup admin role. What have you got?
    options: ["Isolation, since the accounts differ", "One credential that can destroy everything", "Immutability", "An offline copy"]
    answer: 1
    why: A second account separates nothing if one login reaches both.
  - q: Your alert fires when a backup job reports failure. The scheduler host dies. What happens?
    options: ["The alert fires at once", "The next job sends a warning", "Nothing, because no job ran to report anything", "The storage service reports it"]
    answer: 2
    why: Silence looks like success. Alert when the newest good backup is older than it should be.
  - q: Why test a retention period in governance mode before using compliance mode on S3 Object Lock?
    options: ["Compliance mode is slower to write", "Governance mode costs nothing to store", "Compliance mode cannot be undone, even by the root user", "Governance mode encrypts the objects twice"]
    answer: 2
    why: In compliance mode a locked version cannot be deleted before it expires by anyone. A wrong period is a bill you keep paying.
sources:
  - title: "NCSC: Principles for ransomware-resistant cloud backups"
    url: https://www.ncsc.gov.uk/collection/ransomware-resistant-backups/principles-for-ransomware-resistant-cloud-backups
    note: The five principles used as the review list
  - title: "AWS: S3 Object Lock"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
    note: Governance and compliance modes
  - title: "AWS: Deleting AWS KMS keys"
    url: https://docs.aws.amazon.com/kms/latest/developerguide/deleting-keys.html
    note: Waiting period of 7 to 30 days, then irreversible
  - title: "AWS Backup: Logically air-gapped vaults"
    url: https://docs.aws.amazon.com/aws-backup/latest/devguide/logicallyairgappedvault.html
    note: Locked vaults shareable with other accounts, with multi-party approval for recovery
  - title: "AWS Backup: Restore testing"
    url: https://docs.aws.amazon.com/aws-backup/latest/devguide/restore-testing.html
    note: Scheduled test restores with optional validation
  - title: "PwC: Conti cyber attack on the HSE, post incident review"
    url: https://about.hse.ie/api/v2/download-file/file_based_publications/conti_cyber_attack_on_the_hse_full_report.pdf
    note: Recommends backups an attacker with full control of production cannot reach
---
Most backup setups protect against a dead disk and nothing else. They run under the same login as production, so whoever can destroy the data, by mistake or with stolen access, can destroy the copies in the same sitting.

Treat backups as a system of their own, with its own access, its own alarms and its own tests.

```predict
q: An attacker holds your production administrator role. Your backups are in a second account that the role cannot reach, encrypted with a key that lives in the production account. Are the backups safe?
options: ["Yes, they are in another account", "Yes, encrypted data cannot be harmed", "No, deleting the key destroys them without touching them"]
answer: 2
why: An encrypted backup without its key is noise. The key must be as hard to destroy as the data.
```

## The rule of thumb

**3-2-1-1-0**: three copies, on two kinds of system, one of them elsewhere, one immutable or offline, and zero errors when you verify a restore. It is a mnemonic, not a standard. The British Library said its new infrastructure would follow a similar pattern, with immutable, air-gapped, offsite and hot copies.

The better test is the question from [the first lesson](/learn/recovery/replication-is-not-backup): what single credential or action removes every copy?

Separation comes in steps, each stronger than the last:

1. Another region, same account. Survives a region, not a thief.
2. Another account with its own logins, which production can write to and never delete from.
3. Immutability on top, so that nobody deletes early.
4. Another provider or your own hardware.
5. Offline media that no network reaches.

## A review you can run today

The UK's National Cyber Security Centre gives five principles for cloud backups. As questions:

- Can a backup be altered or deleted before its time, by anyone?
- Can an attacker lock you out of every account that reads the backups?
- Can you restore an older version if newer ones are poisoned?
- Are the encryption keys protected from deletion and loss?
- Do mass deletions, stopped jobs and retention changes raise an alert through a channel that survives your own estate being taken?

On AWS, a logically air-gapped vault is locked in compliance mode and can be shared with another account for recovery, with multi-party approval as an option for when the owning account is lost. On S3, Object Lock in compliance mode stops every user, root included, from removing a version before its date. Governance mode lets specially permitted users override, which is what you want while testing.

```ini
# an example policy, not a default
full_backup        = weekly
log_archive        = continuous
point_in_time_days = 14
daily_copies_days  = 60
monthly_copies     = 12 months, immutable, second account
```

Choose retention by how late you might notice. Corruption and intruders can sit for weeks before anyone sees them.

## Keys

AWS KMS will not delete a key at once. It waits 7 to 30 days, 30 by default, and after that the deletion cannot be reversed. That wait is your chance, so alarm on any key scheduled for deletion or disabled. Keep a backup tool's passphrase offline, where two people can reach it.

## Alarm on silence

Watch these from outside the system that takes the backups:

- Age of the newest good backup, and of the newest **restored** one.
- Size. A sudden drop usually means something stopped being included.
- Any delete, lock or retention change.

A restore test turns a file into evidence. Restore on a schedule into an isolated account, start the system, run a few checks that prove the data is right, record the time, destroy it. AWS Backup can schedule the mechanics, but the checks are yours to write. [Database restores](/learn/databases/backups-you-have-restored) have their own lesson.

## The deletion you owe someone

Immutable backups collide with requests to erase personal data. State how long backups live, keep them out of normal use, and keep a list of erasures to apply again after any restore. That last step is the one people forget. Ask a lawyer what your law requires.

```size
small: Provider backups, plus a weekly export to a second provider under another login. Turn on versioning there.
medium: A separate backup account with immutability, age alerts, and a monthly automated restore.
large: A backup account or organisation that no production identity can administer, multi-party approval for destructive actions, continuous restore testing and a named owner.
```

## Where it still bites

Immutability also locks in mistakes: a runaway job can fill a locked vault that you then pay for until it expires. And a backup that faithfully copies an intruder's changes is clean in every technical sense, which is why [recovery after ransomware](/learn/recovery/after-ransomware) is its own problem.

## When to skip it

Do not buy immutability for data you can rebuild from a source you already protect. Protect the source.
