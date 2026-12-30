---
title: Decide who fails over, on what signal, before the night you need to
summary: Name the decider, set a time limit and the data you may lose, and plan the way back before you go.
level: expert
minutes: 11
verified: 2026-12-31
terms: [failover, failback, reconciliation, fencing, timebox, fail forward]
models: [one-way-door, one-change-at-a-time]
check:
  - q: The provider says it is investigating. Failover takes 30 minutes and may lose a minute of writes. What makes the decision easier?
    options: ["Waiting until the provider gives a root cause", "A limit agreed beforehand for how long you wait without a credible estimate", "Asking every engineer to vote", "Failing over at the first error"]
    answer: 1
    why: A time limit turns an open argument into a check against the clock, and it was agreed by people who were calm.
  - q: After an unplanned failover the old primary returns with writes the new one never received. What comes first?
    options: ["Make it the primary again", "Delete it so it cannot confuse anyone", "Stop it taking writes and keep its disk", "Merge its tables into the new primary"]
    answer: 2
    why: Fence it so the histories stop diverging, and keep the only copy of those writes until they are dealt with.
  - q: Why can waiting for the failed region be the right choice?
    options: ["Providers always recover within an hour", "Promotion can lose data permanently, while downtime ends", "Failover tools are unreliable by design", "Customers prefer errors to stale data"]
    answer: 1
    why: An outage is painful and finite. Writes lost or split across two primaries may take days to repair or never come back.
sources:
  - title: "GitHub: October 21 post-incident analysis"
    url: https://github.blog/news-insights/company-news/oct21-post-incident-analysis/
    note: A 43 second network cut, automatic cross-country promotion, diverged writes and 24 hours of degradation
  - title: "Temporal: How developers kept running during the AWS us-east-1 outage"
    url: https://temporal.io/blog/how-devs-kept-running-during-the-aws-us-east-1-oct-20-2025
    note: Proactive failover, and an auto-failover workflow that depended on the failing region
  - title: "AWS: Disaster recovery options in the cloud"
    url: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
    note: Using data plane operations for failover
  - title: "Railway: Incident report on the May 2026 GCP account outage"
    url: https://blog.railway.com/p/incident-report-may-19-2026-gcp-account-outage
    note: Workloads elsewhere lost when cached routes from the suspended control plane expired
---
In most region failovers the slowest component is a person deciding. That is not cowardice. Promoting a copy can throw data away for good, nobody has done it in production, and the provider might fix things in ten minutes.

Those are fair reasons to hesitate. Settle them on a quiet afternoon.

```predict
q: In 2018 GitHub lost the link between a network hub and its main data centre for 43 seconds. Automation promoted databases on the other coast. How long was service degraded?
options: ["43 seconds", "About 5 minutes", "About an hour", "About 24 hours"]
answer: 3
why: Each side ended up with writes the other lacked, so GitHub could not simply switch back. It chose data integrity over speed and reported 24 hours and 11 minutes of degraded service.
```

## Settle these in advance

- **Who decides.** One named person and a deputy. A committee waits for agreement while the clock runs.
- **On what signal.** Measured from outside the failing region, such as synthetic orders failing from two other places.
- **A timebox.** For example: if tier 1 is down for 20 minutes with no credible estimate shorter than our failover time, we go.
- **The data you may lose.** "Up to 60 seconds of writes" is a permission the decider can use. "None" means they cannot act.
- **The way back.** What returning will cost, or that you will not return.

Then compare two numbers: the expected remaining outage, against the time to fail over plus the cost of coming back.

## Automate the steps, choose about the trigger

Automatic failover suits moves that are cheap and reversible, such as shifting stateless traffic between zones. Where promotion can lose writes, script every step and keep a person on the trigger. GitHub's change afterwards was to stop its tool promoting database primaries across regions.

Check that the machinery works without the region you are leaving. Temporal reported that in October 2025 a few customer namespaces stalled because the workflow triggering auto-failover had an undetected dependency on us-east-1. Use data plane actions where you can: records and routing switches that already exist.

Look for quieter links too. Railway's workloads outside Google Cloud stayed up after Google suspended its account in May 2026, until cached routes expired, because the routing control plane lived there.

## The switch

1. Fence the old primary so that it cannot accept writes. Without this you risk two.
2. Stop background jobs that send, charge or publish.
3. Promote. Record the last position replicated.
4. Check capacity and quotas, then move traffic in steps.
5. Run your business checks before declaring success.

## Reconciliation

The old primary may hold writes that never arrived. Keep its disk. Extract them and sort them into three piles: safe to replay, mergeable by a rule, and questions for the business, such as a payment or a seat sold twice. Then check the outside world: emails sent, cards charged, messages consumed again. Idempotency keys earn their keep here. GitHub reported 954 unreplicated writes on one busy cluster, to be replayed or followed up with users.

## Failback, or not

Returning is usually harder. The old site is stale, must be rebuilt as a replica, and everyone has stopped being alarmed. Do it as a planned change, at a quiet hour, with replication caught up. Or do not return: if both sites are equal, stay. Temporal's customers did both.

Walk it end to end in [fail over and back](/stories/fail-over-and-back), and try the mechanics in [the failover lab](/labs/failover).

```size
small: No standby to fail to. Decide who restores from backup and after how long, and write their phone number down.
medium: A one-page decision card, a scripted switch, and a rehearsal twice a year that includes the return.
large: A rota of deciders with authority to lose a stated amount of data, signals from outside the region, automated steps and routine drains.
```

## Where it still bites

The clean failure is rare. A region that is half broken gives you health checks that flap, replication that lags and a status page that says little. A timebox does not tell you what is wrong. It tells you when to stop finding out and act.

Failing over into an impaired or crowded region can make things worse.

## When to ignore this

If your plan for a region loss is to wait, write that down with the owner's agreement. Then you have decided, which is the point.
