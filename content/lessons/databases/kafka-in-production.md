---
title: Kafka keeps your messages only as well as three settings say
summary: Set replication and acknowledgements for no silent loss, size partitions, watch lag and handle duplicates.
level: operate
minutes: 11
verified: 2026-12-31
applies: Apache Kafka 4.2 to 4.3
terms: [kafka, partition, consumer group, isr, in sync replicas, min.insync.replicas, acks, consumer lag, kraft, share groups, exactly once]
models: [numbers-before-opinions, make-it-visible]
check:
  - q: A topic has replication factor 3, min.insync.replicas 1 and producers using acks=all. Two brokers fall out of sync. What does a successful write mean?
    options: ["All three brokers have it", "Possibly only one broker has it", "The write is refused", "It is on two brokers"]
    answer: 1
    why: acks=all means all replicas currently in sync, which may be one. min.insync.replicas of 2 makes the broker refuse instead.
  - q: A consumer processes a message, then crashes before committing its offset. What happens on restart?
    options: ["The message is skipped", "The message is delivered again", "The partition is lost", "Kafka rolls back the processing"]
    answer: 1
    why: This is at-least-once delivery. The handler must cope with seeing the same message twice.
  - q: A topic has 6 partitions and 10 consumers in one group. Lag is growing. What happens if you add 5 more consumers?
    options: ["Lag falls by a third", "Nothing, because at most 6 are doing work", "Partitions split automatically", "Ordering is lost"]
    answer: 1
    why: Each partition goes to one consumer in a group. The extra consumers sit idle.
sources:
  - title: "Apache Kafka: Design"
    url: https://kafka.apache.org/43/design/design/
    note: ISR, committed messages and delivery semantics
  - title: "Apache Kafka: Broker configuration"
    url: https://kafka.apache.org/43/configuration/broker-configs/
    note: Defaults for min.insync.replicas, unclean election and retention
  - title: "Apache Kafka: Producer configuration"
    url: https://kafka.apache.org/43/configuration/producer-configs/
    note: acks and idempotence defaults
  - title: "Apache Kafka: Basic operations"
    url: https://kafka.apache.org/43/operations/basic-kafka-operations/
    note: Adding partitions changes key mapping; checking consumer lag
  - title: "Apache Kafka: KRaft"
    url: https://kafka.apache.org/43/operations/kraft/
    note: Controller quorum sizing
  - title: "Apache Kafka: Upgrade notes for 4.2"
    url: https://kafka.apache.org/42/getting-started/upgrade/
    note: Share groups production ready
---
Kafka is a set of replicated logs. It can be very safe or quietly lossy, and the difference is a few settings, one of which defaults to the lossy side.

First check that you need it. A table used as a queue serves modest volumes with nothing new to operate. See [do we need Kafka](/incidents/do-we-need-kafka).

```predict
q: A new broker with default settings. A producer uses acks=all. What is the fewest copies a successful write may have?
options: ["One", "Two", "Three"]
answer: 0
why: min.insync.replicas defaults to 1. If the followers have dropped out, "all in-sync replicas" is the leader alone.
```

## Durability

A topic is split into partitions. Each has a leader and followers. The **in-sync replicas** (ISR) are those caught up. A message is committed when all of them have it.

```bash
kafka-topics.sh --bootstrap-server localhost:9092 --create --topic orders \
  --partitions 12 --replication-factor 3 --config min.insync.replicas=2
```

With producers on `acks=all` (the default, with idempotence, in current clients) this survives one broker loss with writes continuing. Lose two and writes are refused, which is what you asked for. Keep `unclean.leader.election.enable` at `false`, its default: `true` lets a stale replica lead and discards messages.

Kafka 4 runs without ZooKeeper. A quorum of **KRaft** controllers holds the metadata, typically three or five, and a majority must be alive. Keep them separate from brokers in anything critical.

## Partitions are your unit of everything

Order is kept only within a partition, and a consumer group gives each partition to one consumer. So partitions cap parallelism.

`partitions >= peak messages per second / messages one consumer handles per second`

At 5,000 a second and 20 ms per message, one consumer does 50 a second, so you need at least 100. Add headroom before launch, because adding partitions later changes which partition a key goes to and breaks per-key order.

Kafka 4.2 made **share groups** production ready: consumers share partitions and acknowledge one record at a time. Use them for work queues where order does not matter.

## Lag

```bash
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \
  --describe --group billing
```

The `LAG` column counts messages. What matters is time: `lag / consume rate` behind, and `lag / (consume rate - produce rate)` to catch up. Alert on lag that keeps growing. If it reaches your retention (7 days by default), unread messages are deleted.

One partition lagging usually means a hot key or one bad message. All of them lagging means too few consumers or a slow dependency.

## Delivery

Committing the offset after processing gives **at least once**: a crash repeats work. Committing before gives **at most once**: a crash loses it. Kafka transactions give exactly once when you read from Kafka and write to Kafka. An email or a payment is outside them, so record a message ID where you write the effect, and skip what you have seen.

```size
small: You probably need a table or a managed queue, not Kafka. If you use a managed Kafka, set replication 3, min.insync.replicas 2 and lag alerts.
medium: Managed, or three brokers across three zones with separate controllers. Idempotent consumers and a dead-letter topic from the start.
large: Quotas per client, rack-aware replicas, tiered storage for long retention, and owners for every topic.
```

## Where it still bites

A slow consumer that exceeds its processing deadline is removed from the group, the partitions move, the next consumer meets the same message, and the group churns. Under-replicated partitions are the early warning on the broker side. And a full broker disk takes partitions offline, so watch growth per topic.

## When to skip the strict settings

For metrics and clickstreams where a gap is harmless, replication 2 or `acks=1` saves money and latency. Write that decision on the topic, so nobody later sends payments through it.
