---
title: Under-building usually fails on the boring things
summary: Learn which missing basics turn growth or an ordinary mistake into an outage, and what each would have cost.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [under-building, outage, backups, load testing, capacity, admission control]
models: [make-it-visible, replication-is-not-backup, numbers-before-opinions]
check:
  - q: Backups run nightly and report errors by email. Nobody has seen an error in a month. What do you know?
    options: ["The backups are good", "Nothing until you restore one", "The database is healthy", "The email system works"]
    answer: 1
    why: Silence can mean success, or a job that fails and cannot tell you. Only a restore shows that a usable copy exists.
  - q: A ticket sale opens at 10:00 and demand may be 50 times normal. Which preparation matters most?
    options: ["Autoscaling that reacts to CPU", "A waiting room that admits a tested rate", "A second region", "Faster build pipelines"]
    answer: 1
    why: Demand arrives in seconds, faster than new machines are useful, and the database does not scale that way. Admitting a rate you have tested keeps the sale working.
  - q: An events table has a 32-bit ID at 80% of its range and growing. What kind of problem is this?
    options: ["A scaling problem that needs more servers", "A dated deadline that can be computed today", "A problem for the next major version", "A monitoring problem only"]
    answer: 1
    why: Rows remaining divided by the insert rate gives a date. More servers do nothing, and the migration on a large table takes real time.
sources:
  - title: "InfoWorld: Friendster scales the network with open source"
    url: https://www.infoworld.com/article/2211125/friendster-scales-the-network-with-open-source.html
    note: The 2003 performance crisis, the friend-network query and the rebuild
  - title: "GitLab: Postmortem of database outage of January 31 (2017)"
    url: https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/
    note: Backups that failed silently and what was lost
  - title: "GAO-15-238: Healthcare.gov"
    url: https://www.gao.gov/products/gao-15-238
    note: Launched without full testing, with weak oversight
  - title: "SEC order: Knight Capital Americas LLC (2013)"
    url: https://www.sec.gov/litigation/admin/2013/34-70694.pdf
    note: Manual deployment to seven of eight servers
  - title: "Ticketmaster: Taylor Swift, The Eras Tour onsale explained"
    url: https://business.ticketmaster.com/press-release/taylor-swift-the-eras-tour-onsale-explained/
    note: Request volume against the previous peak
  - title: "Signal v. Noise: Basecamp read-only outage"
    url: https://signalvnoise.com/svn3/postmortem-on-the-read-only-outage-of-basecamp-on-november-9th-2018/
    note: A known limit reached before the fix was finished
---
"Start simple" is good advice that gets used to excuse sloppy work. The well-known failures of small thinking are rarely about lacking Kubernetes or a message broker. They are about a restore nobody tried, a load nobody generated and a step done by hand.

```predict
q: A company has five kinds of backup and replication for its database. The primary's data is deleted by mistake. How many are likely to give a quick, complete recovery if none has been tested?
options: ["All five", "At least three", "Possibly none", "Exactly one"]
answer: 2
why: GitLab listed this situation in 2017. Their nightly dumps had been failing, and they restored from a snapshot about six hours old.
```

## A restore nobody tried

On 31 January 2017 an engineer at GitLab, repairing replication, removed the data directory on the primary by mistake. The nightly `pg_dump` files did not exist: the job ran version 9.2 against a 9.6 database and failed, and the failure emails were being rejected. A snapshot taken by hand six hours earlier saved most of it. Database changes in that window, affecting roughly 5,000 projects, were lost.

The cheap preparation is a scheduled restore to a spare machine, and an alert when it has not succeeded. It costs little and it would have found both faults.

## A query that grows with success

Friendster, an early social network, was overwhelmed within months of opening in 2003. Building a member's extended friend network was one of the expensive parts, and its engineers described large networks that could not be searched before the browser gave up. They rewrote much of the site and reworked the database, with the new version finished in June 2004.

The lesson is narrow. A feature whose cost grows with the number of connections is a scaling decision. Load test with the data you expect, not the data you have, and cap the expensive thing until you know its price. It is fair to add that this account comes from a story about the recovery, and that many things decide a social network's fate.

## A launch without a rehearsal

The US government's auditors found that Healthcare.gov and its supporting systems were not fully tested before the 2013 launch, and that project oversight was not effective. No amount of hardware replaces an end-to-end test under load with one person accountable.

Demand can also be far beyond plan. Ticketmaster reported 3.5 billion system requests during a 2022 Taylor Swift presale, four times their previous peak, and pointed to bots and uninvited visitors. When a peak can be hostile or unbounded, decide in advance how many to admit and make the rest wait.

## A step done by hand

Knight Capital, a US trading firm, copied new code to seven of its eight order servers in 2012 and missed one. No second person checked. A reused flag woke old code on that server, which sent millions of orders in about 45 minutes. The firm lost more than $460 million. Nothing here was about scale.

## A limit with a date on it

Basecamp ran out of 32-bit IDs while the fix was under way. Limits such as ID range, disk space and certificate expiry can be turned into dates today.

```size
small: A restore you have done, a deploy that is one command, an uptime check. An afternoon.
medium: A standby or a timed restore, a rollback you have tried, alerts that arrive, and a load test before any dated event.
large: N+2 capacity, admission control in front of bursts, dated limits on a dashboard, and regular restore and failover exercises.
```

## Where it bites

After a story like these, teams over-correct and buy five things. GitLab already had several mechanisms. What was missing was proof that one worked.

Hindsight also flatters. These teams had other work and real deadlines. Ask which of the same gaps you have this week.

## When to ignore this lesson

If the data is disposable and the users are you, skip it. A demo environment needs no restore drill.
