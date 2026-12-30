---
title: Delete nothing you cannot bring back
summary: Find idle, orphaned and oversized resources, and remove them in steps that can be undone.
level: operate
minutes: 9
verified: 2026-12-31
applies: AWS CLI v2, us-east-1 list prices, December 2026
terms: [waste, orphaned volume, idle resource, scheduling non-production, extended support, public IPv4]
models: [chestertons-fence, one-way-door]
check:
  - q: A volume has been unattached for four months and nobody claims it. What do you do?
    options: ["Delete it now", "Snapshot it, then delete the volume", "Attach it to a spare server", "Leave it for ever"]
    answer: 1
    why: The snapshot costs less than the volume. Keep it for a set time, so the way back stays open until someone would have noticed.
  - q: A staging environment is used 50 hours a week. Stopping its compute outside those hours saves about what share of that compute?
    options: ["30%", "50%", "70%", "90%"]
    answer: 2
    why: 1 - 50 / 168 is about 70%. Storage, addresses and NAT gateways keep billing.
  - q: A server shows 2% CPU for a month. Which fact would most change your plan to remove it?
    options: ["It is old", "It is the standby for the database", "It has no tags", "It runs Linux"]
    answer: 1
    why: Idle by design is insurance. Removing it saves money until the day the primary fails.
sources:
  - title: "AWS price list: Amazon EC2, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/us-east-1/index.csv
    note: Volume and snapshot prices
  - title: "AWS price list: Amazon VPC, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.csv
    note: Public IPv4 addresses billed in use or idle, and NAT gateway hours
  - title: "Amazon EKS pricing"
    url: https://aws.amazon.com/eks/pricing/
    note: $0.10 an hour in standard support, $0.60 in extended support
  - title: "AWS price list: Amazon RDS, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/us-east-1/index.csv
    note: Extended Support per vCPU-hour
  - title: "Amazon EBS: deleting snapshots"
    url: https://docs.aws.amazon.com/ebs/latest/userguide/ebs-deleting-snapshot.html
    note: Snapshots that back a registered image cannot be deleted
---
Most first-year savings are things nobody would miss: a disk from a dead server, a test cluster from a demo. The risk is the one item in fifty that someone does miss. So the skill is not finding waste. It is removing it so that a mistake costs an hour.

```predict
q: A sweep finds a database replica with no queries for 30 days. What is it most important to check?
options: ["Its instance size", "What it is kept for", "Its monthly price", "Its creation date"]
answer: 1
why: A disaster recovery copy or a quarter-end report looks exactly like waste on a 30 day graph.
```

## Where to look

- Unattached volumes, and snapshot chains for machines that are gone
- Load balancers with no targets
- Public IPv4 addresses, at $0.005 an hour each, used or idle
- Non-production running nights and weekends
- Forgotten GPU notebooks and demo clusters
- Old versions on paid extended support

That last one is pure waste. An EKS cluster costs $0.10 an hour in standard support and $0.60 in extended support, about $365 more a month each. RDS Extended Support adds $0.10 per vCPU-hour in years one and two, which on a 2 vCPU database is $146 a month. The fix is an upgrade you owed anyway.

```bash
aws ec2 describe-volumes \
  --filters Name=status,Values=available \
  --query 'Volumes[].[VolumeId,Size,VolumeType,CreateTime]' \
  --output table
```

## Take it away in steps

1. **Name an owner.** Ask. Read the tags and the audit log.
2. **Stop or detach** first. Wait at least one business cycle that would use it, a month if there is month-end work.
3. **Keep a way back.** Snapshot, export the config, note the DNS name.
4. **Delete**, one kind at a time, and record what went.

```bash
vol=vol-0123456789abcdef0
snap=$(aws ec2 create-snapshot --volume-id "$vol" \
  --description "final copy of $vol" --query SnapshotId --output text)
aws ec2 wait snapshot-completed --snapshot-ids "$snap"
aws ec2 delete-volume --volume-id "$vol"
```

A 500 GB gp3 volume is $40 a month. Its snapshot is at most $25, at $0.05 per GB of data actually written.

Schedules beat clean-ups for non-production: 50 hours of use in a 168 hour week means about 70% off that compute. A stopped instance still pays for its disks.

Then stop the waste returning: expiry tags on temporary environments, retention rules, automatic deletion of preview environments when a branch closes.

```size
small: An hour, once a quarter, reading the whole resource list and the bill.
medium: A monthly sweep with a named person, off-hours schedules for non-production, expiry on temporary things.
large: Automated policy that tags, warns, stops and later deletes in non-production. Production removal stays a human decision.
```

## Where it still bites

Things used rarely are the danger: the yearly audit export, the certificate renewal box, the copy of data kept for a legal hold. Before removing something odd, find out [why it is there](/learn/judgement/do-we-need-this-yet). And [backups in a second account](/learn/recovery/backups-as-a-system) are not duplicates.

## When to ignore this lesson

If the sweep would save $40 a month and take two days, do the schedule and the expiry rules, which run by themselves, and skip the hunt. Try [find the leak](/labs/find-the-leak) to practise choosing.
