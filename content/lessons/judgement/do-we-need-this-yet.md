---
title: Adopt the heavy tool when you can name the pain
summary: Honest triggers for Kubernetes, Kafka, microservices, sharding, service mesh and a second region.
level: design
minutes: 10
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [Kubernetes, Kafka, microservices, sharding, service mesh, multi-region, trigger]
models: [count-the-pagers, smallest-version, numbers-before-opinions]
check:
  - q: Reports are slowing the main database. What should be tried before sharding?
    options: ["A service mesh", "Indexes and a read replica for the reports", "A second region", "Kafka between the app and the database"]
    answer: 1
    why: Reports are reads that can be slightly old. A replica and better indexes address that without splitting the data, which is very hard to undo.
  - q: Which is the clearest reason to adopt Kafka?
    options: ["Emails should be sent after the response", "Several teams must each read and replay the same stream of events", "The app has 10,000 daily users", "A job sometimes fails and must be retried"]
    answer: 1
    why: Kafka keeps events so that independent consumers can read them again. Background jobs and retries fit a jobs table or a managed queue.
  - q: A single-region app had one provider outage this year. A manager asks for live traffic in two regions. What should come first?
    options: ["Put a price on an hour of downtime and test a restore elsewhere", "Deploy the app to both regions at once", "Move the database to a second provider", "Add a service mesh across regions"]
    answer: 0
    why: Two live regions bring conflicting writes and double the running cost. The price of downtime says whether that is worth it, and a tested restore is the cheaper step.
sources:
  - title: "Apache Kafka: Introduction"
    url: https://kafka.apache.org/intro
    note: Stored, replayable events with many independent consumers
  - title: "Kubernetes documentation: Considerations for large clusters"
    url: https://kubernetes.io/docs/setup/best-practices/cluster-large/
    note: The scale one cluster is designed for
  - title: "Martin Fowler: MicroservicePremium"
    url: https://martinfowler.com/bliki/MicroservicePremium.html
    note: Services add cost that only a complex system repays
  - title: "OpenAI: Scaling PostgreSQL"
    url: https://openai.com/index/scaling-postgresql/
    note: Why they moved some workloads away and did not shard the existing database
  - title: "Amazon EKS pricing"
    url: https://aws.amazon.com/eks/pricing/
    note: The control plane charge, standard and extended support
---
Every tool on this list is good. Each solves a real problem that some people have. The question is whether you have it, and you can usually answer with a number.

```predict
q: Which of these is the soundest reason for a team to adopt Kubernetes?
options: ["Most companies use it", "Eight teams ship dozens of services and someone will own the platform", "The one application needs zero-downtime deploys", "It will be needed in a few years"]
answer: 1
why: Kubernetes pays back when many teams share one way of running things and someone looks after it. Two servers and a load balancer already deploy without downtime.
```

## Eight questions

1. What measured problem does it solve? Show the number.
2. When will today's setup stop coping, and how do we know?
3. What is the simplest change that fixes it?
4. Who gets woken by it, and who has run it before?
5. What does it cost a month, people included?
6. Can we take it out again?
7. What will we remove?
8. What would make us undo it?

If the first, second or fourth has no answer, the answer is not yet.

## Triggers worth believing

These thresholds are rules of thumb to argue with, not measurements.

| Tool | Adopt when | Try first |
|---|---|---|
| Kubernetes | Many services and teams, and a named owner. Or a real need such as scheduling GPUs | A PaaS, containers on two servers, a managed container service |
| Kafka | Several independent consumers need to replay a stream, or volume beyond a simple queue | A jobs table, a managed queue |
| Microservices | Teams block each other despite modules, or one part scales, fails or must be secured differently | Module boundaries, faster CI |
| Sharding | Writes or data will pass one large machine within the time a migration takes | Indexes, a bigger machine, archiving, partitioning, replicas |
| Service mesh | Many services in several languages need one way to encrypt and control traffic | TLS and timeouts in a shared library |
| Second live region | A contract, a law, distant users, or downtime that costs more than the whole exercise | Two zones, and backups you can restore elsewhere |

The size of the gap matters. A Kubernetes cluster is designed for up to 5,000 nodes. If your whole company fits on three, the features that make it powerful are features you maintain and do not use. On AWS the control plane alone is $0.10 an hour, about $73 a month, which is minor. It is $0.60 if you fall behind on versions. The real bill is the upgrades.

Sharding is the hardest to walk back. OpenAI, with far more load than most of us will see, chose not to shard their existing Postgres, because changing hundreds of endpoints could take months or years. They offloaded reads and moved the write-heavy, easily split work elsewhere.

```size
small: The answer to all six is no. A managed platform, one database, a jobs table.
medium: Still no to all six in most cases. Spend the effort on a standby, deploys and alerts.
large: Some are now yes, one at a time, each with an owner and a written trigger. Adopting two at once means debugging two new systems with one set of people.
```

## Where it bites

Triggers can arrive faster than the migration. If moving off your current design takes six months and you have three months of growth left, you are already late. Watch the trend and count backwards from the limit.

Waiting for pain also fails for work that has a long lead. Compliance, data residency and a signed availability target are known in advance. Plan for them when they are signed, not when they are breached.

## When to ignore this lesson

If your team already runs one of these well, using it for one more small thing is cheap. The price is mostly in learning and operating it, and that is paid.

If the tool is the product, such as a company that sells Kubernetes add-ons, adopt it on day one.
