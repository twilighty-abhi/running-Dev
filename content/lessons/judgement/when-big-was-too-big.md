---
title: The famous reversals are narrower than the headlines
summary: Read the Prime Video, Segment, Istio and graph-processing stories at their true size, and take the real lesson.
level: design
minutes: 10
verified: 2026-12-31
terms: [over-engineering, reversal, serverless, monolith, COST metric, scope of a claim]
models: [numbers-before-opinions, follow-one-request, count-the-pagers]
check:
  - q: What did the 2023 Prime Video article describe?
    options: ["All of Prime Video moving to a monolith", "One audio and video quality monitoring tool being consolidated", "Amazon abandoning serverless", "A move from a cloud to owned servers"]
    answer: 1
    why: It was a single monitoring service. It moved from Step Functions, Lambda and S3 to one process on ECS and EC2, still on AWS.
  - q: A pipeline passes video frames between functions through object storage, billed per request. What should have raised doubt at design time?
    options: ["The programming language", "Requests per second of video", "The choice of region", "The lack of a service mesh"]
    answer: 1
    why: High volume data through per-request pricing multiplies. The multiplication is possible before any code is written.
  - q: A distributed system gets twice as fast when you double its machines. What can you still not tell?
    options: ["Whether it scales at all", "If one machine beats it", "Whether it uses the network", "Whether it has more nodes"]
    answer: 1
    why: Good scaling can come from spreading a large overhead. Comparing with a competent single-machine version shows whether the cluster is worth anything.
sources:
  - title: "InfoQ: Prime Video switched from serverless to EC2 and ECS to save costs"
    url: https://www.infoq.com/news/2023/05/prime-ec2-ecs-saves-costs/
    note: A report that quotes the team's own article, whose original address now redirects elsewhere
  - title: "Twilio Segment: Goodbye Microservices"
    url: https://www.twilio.com/en-us/blog/developers/best-practices/goodbye-microservices/
    note: The consolidation and its stated trade-offs
  - title: "McSherry, Isard and Murray: Scalability! But at what COST? (HotOS 2015)"
    url: https://www.usenix.org/conference/hotos15/workshop-program/presentation/mcsherry
    note: Comparing parallel systems with one good thread
  - title: "DHH: Our cloud-exit savings will now top ten million over five years"
    url: https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-ten-million-over-five-years-c7d9b5bd
    note: One company's numbers for leaving a cloud, with their own caveats
  - title: "Instagram Engineering: What Powers Instagram (archived)"
    url: https://web.archive.org/web/20221225011955/https://instagram-engineering.com/what-powers-instagram-hundreds-of-instances-dozens-of-technologies-adf2e22da2ad
    note: What a three-engineer team actually ran
  - title: "WhatsApp Blog: 1 million is so 2011"
    url: https://blog.whatsapp.com/1-million-is-so-2011
    note: What the two million figure counted
---
Every few months a story does the rounds: a company deletes its microservices, or its cloud account, and saves a fortune. The stories are mostly true. The conclusions drawn from them mostly are not.

Read each one for three things: what exactly changed, what was true about their load, and what they gave up.

```predict
q: A video quality tool used cloud workflow steps and functions, and stored every frame in object storage between steps. How much of its expected load did it reach before hitting limits?
options: ["About 5%", "About 50%", "About 90%", "All of it, at high cost"]
answer: 0
why: This is the Prime Video team's account of one monitoring tool. State transitions and storage requests drove both the cost and the ceiling.
```

## Prime Video: one tool

The team that monitors stream quality built its checker from AWS Step Functions and Lambda, passing video frames through S3. The orchestration made several state changes for every second of video, and it hit account limits at around 5% of the expected load. They put the whole analysis into one process on ECS, passing frames in memory, and cut operating cost by 90%.

It does not say that Prime Video became a monolith, or that serverless is a mistake. It says that moving a lot of data through parts billed per request and per step is expensive, and that a sum beforehand would have shown it.

## Segment: one pipeline

Segment merged over 140 destination services into one, and accepted weaker fault isolation in exchange. Details are in [monolith or services](/learn/judgement/monolith-or-services).

## COST: the price of spreading work

McSherry and colleagues asked how large a parallel system has to be before it beats one good thread. They named it COST. For PageRank and connectivity on large graphs, several published systems needed hundreds of cores, or never won. This is about those workloads and those systems in 2015. The method is what lasts: compare with the simple version.

## Three numbers that get stretched

**37signals.** DHH reported that after buying about $700,000 of hardware, their cloud bill fell from $3.2 million a year to $1.3 million. They have steady load, an existing team, and space in racks they already rented, which he says is not apples to apples. He also says the cloud can still make sense early on or with wildly varying load.

**Instagram.** Fourteen million users with three engineers is true of their 2011 post. It was not one server: the title says hundreds of instances, with sharded Postgres, over 25 application servers, and clusters of Redis and Memcached.

**WhatsApp.** Two million connections on one server, on 24 cores with Erlang, in 2012. Those are open TCP connections, not two million messages a second, and not your request handler.

```size
small: Do not copy either direction. You have no sprawl to merge and no bill worth moving.
medium: Before adding a distributed part, write the one-machine version of the sum. Keep it in the decision record.
large: Look for your own narrow reversal, such as one hot path with a per-request price, or one set of services that only ever ship together. Change that, not the architecture.
```

## Where it bites

Success stories of simplifying have survivors' bias too. Teams that merged services and regretted it write fewer posts.

And the first design was often reasonable. Building the Prime Video tool from managed parts got it working quickly. The mistake to avoid is keeping a prototype's cost shape after its load has changed.

## When to ignore this lesson

If someone proposes to simplify your system and can show your numbers, you do not need to argue about anyone else's.
