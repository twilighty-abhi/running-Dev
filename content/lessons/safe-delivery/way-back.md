---
title: A rollback works only if the old code can read the new data
summary: Choose between rolling back and fixing forward, and split the changes that would take that choice away.
level: diagnose
minutes: 9
verified: 2026-12-31
terms: [rollback, roll forward, two-phase deployment, backward compatibility, expand and contract]
models: [one-way-door, undo-first]
check:
  - q: Version 2 starts writing a new record format. Version 1 cannot read it. When is it safe to roll back from 2?
    options: ["Always", "Only before any new record has been written", "After a week", "After the database is restarted"]
    answer: 1
    why: Once one record exists in the new format, the old code will meet it. Time makes it worse, because more records pile up.
  - q: You want to move stored messages from format A to format B without losing the way back. What ships first?
    options: ["Code that writes B", "Code that reads A and B but still writes A", "A job that converts old records to B", "Removal of the A reader"]
    answer: 1
    why: Readers go first. Once every server can read B, switching the writer is reversible, because the version you would roll back to still understands B.
  - q: The bad release also has a fix for a security hole that is being exploited. What do you do about its other bug?
    options: ["Roll back the whole release at once", "Switch off or fix only the broken part", "Wait until Monday and watch it", "Restore the last database backup"]
    answer: 1
    why: Rolling back reopens the hole. Going forward, or switching off the faulty feature, keeps the protection you needed.
sources:
  - title: "Amazon Builders' Library: Ensuring rollback safety during deployments"
    url: https://builder.aws.com/content/3F04j2yRAAMBuPSPs50xwXZqg01/ensuring-rollback-safety-during-deployments
    note: Two-phase deployment, bake period, backfill and upgrade-downgrade testing
  - title: "Google SRE book: Introduction"
    url: https://sre.google/sre-book/introduction/
    note: Changes cause most outages; progressive rollout, quick detection and safe rollback
---
When a release misbehaves, go back first and understand later. That reflex is right so often that it is dangerous the one time it is not.

Whether you can go back was decided before you deployed, by what the new version writes and says.

```predict
q: A release compresses session records before storing them. It has a small unrelated bug, and you roll back ten minutes later. What happens?
options: ["Everything is well again at once", "Sessions from those ten minutes break", "All the older sessions are lost", "Nothing, since sessions expire anyway"]
answer: 1
why: The old version does not know it has to decompress. Every record written by the new code is now unreadable to it, and the rollback causes a second fault.
```

## Roll back or go forward

Roll back when the previous version was healthy and can live with everything the new one has done. It is rehearsed, fast and needs no thinking about the cause.

Go forward, or switch off the broken part, when:

- the new version wrote data or sent messages the old one cannot read;
- the database change destroyed something the old code needs;
- the old version has something worse, such as an exploited security hole;
- another team or customer has already built on the new behaviour.

A [feature flag](/learn/safe-delivery/deploy-is-not-release) is often the third way out: the code stays, the broken path stops.

## Two releases for one change

Amazon's technique for format and protocol changes is to deploy in two phases.

1. **Prepare.** Ship code that reads both old and new, and still writes old. Rolling back is harmless, since nothing new exists yet.
2. Check that **every** server has it. One straggler will fail on the first new record.
3. Wait. Amazon calls this a bake period, usually a few days, so that you will not want to go back past the reader.
4. **Activate.** Ship code that writes new. Rolling back lands on version 1 of this pair, which can read it.
5. Much later, rewrite the old records, then remove the old reader.

The same order works for behaviour. To slow a heartbeat from 5 seconds to 10, first teach every receiver to tolerate 10, then change the senders. Databases use the same pattern under the name [expand and contract](/learn/databases/expand-and-contract).

## Test the way down

A rollback nobody has tried is a guess. In a test environment with several servers, deploy to half of them so both versions run together, finish the deploy, then roll back, again in halves. Exercise reads, writes and background jobs at each stage.

A test setup with one server per service cannot find these bugs, because the two versions never meet.

```size
small: Know the one command that puts the previous version back, and run it once on a calm day. For any change to stored data, take a backup and think about the old code.
medium: Keep the last few images, never ship a destructive migration with code, and add "can this be rolled back?" to the pull request template.
large: Two-phase changes by rule, upgrade and downgrade tests in the pipeline, and automatic rollback on alarms with a way to block it when a release is known to be one-way.
```

## Where it still bites

The second phase is safe to undo. Both phases together are not: two versions back cannot read the new format.

Serialisers that drop unknown fields lose data without an error. An old server reads a record, saves it, and the new field is gone.

Rollback does not take back what has left the building: emails sent, cards charged, messages consumed. Those need a repair plan, and the plan is written code, not a button.

Caches, queues and mobile apps hold the new shapes longer than your servers do. An installed app cannot be rolled back at all.

## When to ignore this lesson

A change that only reads, such as a new report page, needs no ceremony. Roll it back and forget it. Two phases cost two releases and a wait, so save them for things that are stored or spoken between machines.

Practise the hard case in [Roll back, or fix forward?](/incidents/rollback-or-forward).
