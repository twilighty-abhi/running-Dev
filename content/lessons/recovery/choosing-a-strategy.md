---
title: The most expensive recovery plan does nothing about a stolen key
summary: Choose a recovery strategy per service and per threat, using cost and recovery time instead of prestige.
level: expert
minutes: 10
verified: 2026-12-31
terms: [backup and restore, pilot light, warm standby, active-active, dr strategy]
models: [blast-radius, smallest-version]
check:
  - q: You run two live regions. An attacker with an administrator key deletes data through the normal API. What does the second region do for you?
    options: ["Serves the old data", "Fails over automatically to a clean copy", "Nothing, because the key and the deletion reach it too", "Slows the deletion enough to stop it"]
    answer: 2
    why: Both regions sit behind the same control and replicate the same writes. A copy the key cannot reach is what helps.
  - q: Which pair best describes pilot light against warm standby?
    options: ["Pilot light needs switching on, warm standby already serves", "Pilot light replicates no data, warm standby replicates it all", "Pilot light covers zones only, warm standby covers regions", "Pilot light is active-active run at a much smaller scale"]
    answer: 0
    why: Both keep data replicated. The difference is whether compute is already running.
  - q: A script deletes the orders table. Which addition shortens recovery and reduces loss the most?
    options: ["A warm standby in another region", "A second zone", "A log that allows restore to any minute", "More application servers"]
    answer: 2
    why: Standbys replay the deletion. Only a copy from an earlier time helps, and the log sets how close to the mistake you get.
sources:
  - title: "AWS: Disaster recovery options in the cloud"
    url: https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
    note: The four strategies, and point-in-time or versioned copies against corruption
  - title: "Google Cloud: Details of the incident affecting UniSuper"
    url: https://cloud.google.com/blog/products/infrastructure/details-of-google-cloud-gcve-incident
    note: A deletion by the provider, and recovery aided by backups and third-party software
  - title: "Help Net Security: AWS says data in Bahrain and one UAE zone cannot be recovered"
    url: https://www.helpnetsecurity.com/2026/09/17/aws-middle-east-outage-permanent-data-loss-bahrain-uae/
    note: A region and a zone whose exclusive data was permanently lost in 2026
---
Recovery strategies are usually drawn as a ladder, from cheap and slow to costly and instant. That picture measures one disaster, the loss of a region. Buy by the ladder and you can spend the most and still be ended by a deletion.

```predict
q: Five plans. Backups in the same account, backups elsewhere with rebuild from code, pilot light, warm standby, two live regions. A thief with your key wipes the account. How many of the five survive, as plain designs?
options: ["One", "Two", "Three", "All but the first"]
answer: 0
why: Only the plan that puts its copy outside the account. A standby in another region is usually managed by the same identities, so whatever can wipe production can wipe it.
```

## Five shapes

- **Backups in the same account.** Snapshots beside what they copy. Fine for a dead disk.
- **Backups elsewhere, rebuild from code.** Copies in another account and provider. After a disaster you build the environment and restore into it.
- **Pilot light.** Data replicated continuously to a second region, servers off until needed.
- **Warm standby.** A small working copy there, able to take some traffic at once.
- **Two live regions.** Both serve. [Regions](/learn/designing-for-failure/regions) covers the write problem this creates.

## The same five against five bad days

These figures come from the model in [the recovery lab](/labs/recovery-strategy). They are illustrations for comparing shapes, not measurements. Cost is what the plan adds to the hosting bill. Each cell is time to return.

| Plan (added cost) | Zone fails | Region gone a day | Table deleted | Key wipes account | Account suspended |
| --- | --- | --- | --- | --- | --- |
| Same account (3%) | 2 min | 24 h | 5 h | never | never |
| Elsewhere, rebuild (6%) | 2 min | 8 h | 5 h | 12 h | 2 days |
| Pilot light (18%) | 2 min | 1 h | 5 h | never | never |
| Warm standby (45%) | 2 min | 15 min | 5 h | never | never |
| Two live regions (115%) | 1 min | 2 min | 5 h | never | never |

Read the columns. The region column improves all the way down. The deletion column never moves. The last two show that money spent on a standby buys nothing there.

Two cheap additions change the table. Copying backups to another provider's account (3 points more) turns every "never" into a recovery. A log that restores to any minute (2 points) brings the deletion down to 3 hours and about 5 minutes of lost data, where the pilot and warm plans alone would lose up to a day.

So "elsewhere, rebuild" with a log costs about 8% and comes back from all five. For most companies that is the place to start. Everything above it buys speed for one kind of failure.

## Choose per service and per threat

One company can sensibly run a warm standby for checkout, plain restore for reporting, and an immutable copy of all of it. Work from the [targets](/learn/recovery/what-the-business-can-lose):

1. For each tier, list the threats that apply.
2. Pick the cheapest shape that meets the target for each.
3. Add the copy that no administrator can destroy, whatever the shape.
4. Check the arithmetic with [a restore](/learn/recovery/restore-arithmetic).

Regions can be lost for good, so the second copy is not optional where data matters. In September 2026 AWS said it could not restore data held only in its Bahrain region, or only in one zone in the UAE, after damage from strikes on its facilities.

```size
small: Backups elsewhere and a script that rebuilds. A log if the provider offers it as a tick box, which managed databases often do.
medium: The same, plus an immutable copy, and pilot light only for the service whose hour of downtime costs more than a month of standby.
large: Warm or active for tier 1, restore for the rest, and point-in-time copies under all of them.
```

## Where it still bites

The standby plans assume the failover works, the region has capacity and your quotas match. A standby that has never taken traffic is an assumption with a monthly bill. And the account-loss rows assume the other copy includes keys, code and state, which [most do not](/learn/recovery/what-nobody-backs-up).

## When to ignore the upgrade

If a day of outage once in several years costs less than 45% on the bill every month, do not buy the standby. Say so in writing to whoever owns the risk.
