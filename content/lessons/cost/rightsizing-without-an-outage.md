---
title: Rightsize from the worst hour of the month, not the average
summary: Pick a smaller size from percentiles and headroom, try it where it can fail safely, and keep the way back open.
level: diagnose
minutes: 11
verified: 2026-12-31
applies: AWS Compute Optimizer and EC2, December 2026
terms: [right-sizing, percentile, headroom, p99, peak, load test, rollback, zone failover]
models: [find-the-constraint, one-change-at-a-time, undo-first]
check:
  - q: A server averages 20% CPU but touches 85% for two hours every Friday lunch. Which figure should size it?
    options: ["The 20% average", "The Friday peak, plus room", "The nightly minimum", "The median"]
    answer: 1
    why: The machine must survive its worst normal hour. Halving it from the average would put Friday at 170%.
  - q: Three zones share a load at 45% CPU each. One zone fails. About how busy are the other two?
    options: ["45%", "55%", "68%", "90%"]
    answer: 2
    why: 3 x 45 / 2 = 67.5%. Idle capacity on a quiet day is what carries you through losing a zone.
  - q: You must shrink the main database. Which plan is safest?
    options: ["Do it Friday night and check Monday", "Load test, change once, watch a peak", "Shrink it by two sizes to be sure of the saving", "Change size and pooler together"]
    answer: 1
    why: One change, proven under load, observed during a real peak, with the old size one step away. Each of the others hides the failure until nobody is looking.
sources:
  - title: "Buildkite: outage post-mortem for August 22nd"
    url: https://buildkite.com/blog/outage-post-mortem-for-august-22nd
    note: A cost-driven downsize of a database and the outage that followed
  - title: "AWS Compute Optimizer: rightsizing preferences"
    url: https://docs.aws.amazon.com/compute-optimizer/latest/ug/rightsizing-preferences.html
    note: Lookback periods, percentile thresholds and headroom
  - title: "AWS Compute Optimizer: EC2 metrics analysed"
    url: https://docs.aws.amazon.com/compute-optimizer/latest/ug/ec2-metrics-analyzed.html
    note: Memory needs the CloudWatch agent
  - title: "Amazon EC2: burstable baseline performance"
    url: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances-unlimited-mode-concepts.html
    note: Baselines and credits on smaller burstable sizes
---
Rightsizing is the cost change most likely to hurt. It looks safe because the graphs show idle machines. Some of that idle is waste, and some of it is what carries you through a sale, a failed zone or a slow query. The job is to tell them apart before the peak does.

In August 2016 Buildkite, short of cloud credits, moved its main PostgreSQL database from an m4.10xlarge to an r3.2xlarge. By their own account they did not load test. They watched into their evening and went to bed before the US peak had properly arrived. The database saturated, health checks that depended on it failed every web server, replacements started from a stale image and then hit an instance limit, and the pager did not wake anyone. They were down for hours.

```predict
q: CPU averages 15% over the last 14 days. What can you conclude about halving the instance?
options: ["It is safe", "Nothing until you see the peaks", "It should be halved twice", "CPU is the only limit that matters"]
answer: 1
why: An average hides peaks, two weeks miss month-end, and other limits shrink with the size.
```

## Collect the right numbers

- **Percentiles of short intervals**, over at least a full business cycle. Look at p99 and the maximum, on 5 minutes or finer, not daily averages.
- **Every limit that shrinks:** memory, disk IOPS and throughput, network bandwidth, database connections.
- **Memory on EC2** is not reported unless you install the CloudWatch agent.

Compute Optimizer looks back 14 days by default (32 or 93 on request) and uses p99.5 CPU. Treat its answer as a candidate. It cannot know about your quarter-end.

## The sum for headroom

`needed capacity = peak use x growth until next review x failover factor / target busy share`

Suppose the peak uses 5 vCPUs, you expect 20% growth, and you want to stay under 70% busy: 5 x 1.2 / 0.7 = 8.6 vCPUs. The 16 vCPU machine can become 12 or so, not 8.

For a fleet across zones, multiply by zones / (zones - 1). With three zones that is 1.5. Remember that [busy servers queue](/learn/judgement/queues-and-busy-servers) long before 100%.

## Change it so you can undo it

1. Write the signal that means "put it back": p99 latency, queue depth, errors. Give it a number.
2. Load test the new size with a realistic mix, or move one server of a pool first.
3. Change one thing. Not size and engine version and pooler together.
4. Change at a quiet hour **and be awake for the next real peak**.
5. Keep the old size one step away. Check that it can be done: a disk that grew cannot shrink, and a database resize means a failover or a restart.

For stateless fleets, prefer fewer instances over smaller ones only while enough remain to lose one. For a [database](/learn/judgement/find-the-bottleneck), fix the worst queries first. That often frees more than the size change and carries less risk.

```size
small: One size down if the peak is under half of it. Watch a busy day. Done.
medium: Quarterly review of the biggest five resources, a memory agent on, one server or replica first, a written rollback number.
large: Recommendations fed to owning teams with their own peaks and failover targets, canaried changes, and a calendar of the events that must be covered.
```

## Where it still bites

Smaller sizes often have lower sustained limits for disk and network, with a burst above. A test of ten minutes runs on the burst and passes. Run it long enough to use the credit up. Autoscaling does not rescue a database, and scaling rules tuned for large instances behave differently on small ones.

## When to ignore this lesson

If the saving is $60 a month on a machine that customers depend on, leave it. If the resource is stateless, behind a load balancer and easy to replace, skip the ceremony: change one, watch, change the rest.
