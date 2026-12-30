---
title: One server and one Postgres go further than you think
summary: Know roughly what a single machine can carry, where each number comes from, and how to get your own.
level: design
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18
terms: [vertical scaling, capacity, pgbench, benchmark, SQLite, single server]
models: [numbers-before-opinions, find-the-constraint]
check:
  - q: An app peaks at 58 requests a second, and each uses 20 ms of CPU. How many CPU cores are busy at peak?
    options: ["About 1", "About 6", "About 20", "About 58"]
    answer: 0
    why: 58 x 0.02 seconds is 1.16 seconds of CPU each second, so just over one core. A four-core server runs this at under a third.
  - q: A vendor shows 28,000 transactions a second on 16 vCPU. Your app does 40 writes a second. What can you conclude?
    options: ["You will get 28,000 too", "Only that writes are unlikely to be the limit", "You need exactly 16 vCPU", "Your queries are too slow"]
    answer: 1
    why: A benchmark runs small, fixed transactions. Yours differ, so the figure is not a promise. A gap of several hundred times still tells you where not to look.
  - q: Which change raises Postgres capacity least when hundreds of app processes each want a connection?
    options: ["Adding a connection pooler", "Making the slowest frequent query faster", "Setting max_connections to 5,000 and doing nothing else", "Running fewer idle connections per process"]
    answer: 2
    why: Each connection costs server resources whether it works or not. A much higher limit adds no capacity to run queries.
sources:
  - title: "ClickHouse: PostgresBench, a reproducible benchmark for Postgres services"
    url: https://clickhouse.com/blog/postgresbench
    note: pgbench results on 4 and 16 vCPU managed instances. Run by a vendor that sells one of the services
  - title: "PostgreSQL 18 documentation: pgbench"
    url: https://www.postgresql.org/docs/18/pgbench.html
    note: How to run it, and how easily it gives meaningless numbers
  - title: "OpenAI: Scaling PostgreSQL to power 800 million ChatGPT users"
    url: https://openai.com/index/scaling-postgresql/
    note: One primary with nearly 50 read replicas, and where writes went
  - title: "AWS: Amazon EC2 M8i instances"
    url: https://aws.amazon.com/ec2/instance-types/m8i/
    note: Sizes of a general purpose machine you can rent
  - title: "Redis documentation: Redis benchmark"
    url: https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/benchmarks/
    note: Sample throughput with and without pipelining
  - title: "SQLite: Appropriate Uses For SQLite"
    url: https://www.sqlite.org/whentouse.html
    note: What a file database can serve, and its limits
---
Many designs start distributed because nobody checked what one machine does. Machines have grown. A general purpose instance on AWS now goes up to 384 vCPUs and 1,536 GB of memory, and you can reach it by changing a setting and restarting.

You will not need that. The point is where the ceiling is, compared with where you are.

```predict
q: A managed Postgres with 4 vCPUs and 16 GB runs the standard pgbench write test on about 100 GB of data. Roughly how many transactions a second should you expect?
options: ["50 to 100", "A few thousand", "Around 100,000", "Over a million"]
answer: 1
why: One published comparison measured roughly 2,700 to 6,300 across services at that size. The spread between providers is mostly about storage.
```

## Numbers to start from

| Thing | What was measured | What to take from it |
|---|---|---|
| Postgres, 4 vCPU, 16 GB | About 2,700 to 6,300 transactions a second | Thousands of small writes |
| Postgres, 16 vCPU | About 8,100 to 28,700 | Storage decides which end |
| Redis, one instance | About 180,000 SET a second on loopback in the docs' example | Rarely your first limit |
| SQLite | Its authors call 100,000 hits a day comfortable, and have shown ten times that | One machine, one writer at a time |

The Postgres rows come from a benchmark run by ClickHouse, which sells one of the services tested. It is pgbench's built-in test: short transactions that update a few rows. Your transactions are not those.

Compare anyway. An app with 10,000 daily users peaks near 58 requests a second. Even if every one of them wrote to the database, you would be using about 2% of the low end.

## The app server

Here the sum is CPU time per request:

`cores busy = requests a second x CPU seconds per request`

At 580 requests a second and 20 ms of CPU each, that is about 12 cores busy. Plan to run them half full and you want 23, which is three 8-vCPU machines, plus one so that a failure or a deploy does not push you over. That fourth machine is about surviving, not speed.

Time spent waiting for a database costs almost no CPU, but it does hold a worker, a connection or some memory. Measure both.

## Get your own number

Published figures tell you the order of magnitude. A test on your hardware tells you the rest. Run it against a throwaway database, never production.

```bash
# about 15 GB of test data
pgbench -i -s 1000 bench
# 32 clients, 8 threads, 10 minutes, progress every 10 seconds
pgbench -c 32 -j 8 -T 600 -P 10 bench
```

The documentation is blunt that it is easy to get meaningless results. Run for minutes, not seconds. Make the data bigger than memory if yours will be. Then replace the built-in script with your own queries using `-f`.

Watch the connection count as you go. Postgres ships with `max_connections` at typically 100, and each connection has a cost. Many app processes need a pooler long before they need a bigger database.

## The top end

OpenAI wrote in early 2026 that ChatGPT and their API ran on a single Postgres primary with nearly 50 read replicas, at millions of queries a second. That needed heavy work: pooling, caching, rate limits, strict rules for schema changes, and moving write-heavy, easily split workloads to other stores. Reads scale a long way on this design. Writes are where it ends.

```size
small: The smallest paid instance is far more than you need. Spend the time on backups instead.
medium: One database at 2 to 4 vCPU and two app instances carry 58 requests a second with room to spare. If they do not, look at queries before machine size.
large: Still often one primary. Load test it, know its write ceiling, move reads to replicas where stale answers are acceptable, and resize before you shard.
```

## Where it bites

One machine is one failure. Capacity says nothing about what happens when it reboots, which is why [the order of growth](/stories/growing-out-of-one-server) adds second copies before it needs speed.

A slow query changes everything. One missing index can turn a millisecond lookup into a scan of millions of rows, and then 58 a second is plenty to fill the machine. Large files, image processing and machine learning inside the request do the same.

## When to ignore this lesson

If your work per request is heavy, such as transcoding video or running a model, these figures do not apply. Measure the work itself.

If a contract or a regulator requires you to survive the loss of a site, you need more than one machine at any load. Buy the second one for that reason and say so.
