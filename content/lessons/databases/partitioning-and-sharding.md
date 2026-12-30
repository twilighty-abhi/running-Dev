---
title: Sharding is the last move, and the shard key is the one you live with
summary: Work through the cheaper moves first, then choose partitions or shards, a key and a resharding plan.
level: design
minutes: 11
verified: 2026-12-31
applies: PostgreSQL 18
terms: [partitioning, sharding, shard key, resharding, logical shards, vertical partitioning, scatter query]
models: [smallest-version, one-way-door]
check:
  - q: An events table is huge and you delete a month of old rows every month. What helps most?
    options: ["Sharding by user", "Monthly partitions, dropped", "A bigger cache", "More read replicas"]
    answer: 1
    why: Dropping a partition is quick and leaves no dead rows to vacuum. Sharding adds machines and does not make the delete cheaper.
  - q: Writes are the limit on your primary. Which of these adds write capacity?
    options: ["Read replicas", "Partitioning inside one server", "Moving some tables to their own database", "Connection pooling"]
    answer: 2
    why: Only more primaries add write capacity. Partitions share one server, and replicas must apply every write.
  - q: Why create many more logical shards than physical servers?
    options: ["It makes queries faster", "You can move whole shards later without re-splitting rows", "It removes the need for backups", "It allows cross-shard transactions"]
    answer: 1
    why: Growing means moving some logical shards to new machines. Re-hashing every row is the alternative, and it is far more work.
sources:
  - title: "PostgreSQL documentation: Table partitioning"
    url: https://www.postgresql.org/docs/current/ddl-partitioning.html
    note: When partitioning pays, detach, and the limit on unique constraints
  - title: "Figma: How Figma's databases team lived to tell the scale"
    url: https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/
    note: Vertical splits first, logical before physical, what was given up, time taken
  - title: "Notion: Sharding Postgres at Notion"
    url: https://www.notion.com/blog/sharding-postgres-at-notion
    note: 480 logical shards on 32 databases, keyed by workspace
  - title: "Notion: The great re-shard"
    url: https://www.notion.com/blog/the-great-re-shard
    note: Growing the number of physical databases later
  - title: "OpenAI: Scaling PostgreSQL"
    url: https://openai.com/index/scaling-postgresql/
    note: Staying on one primary at very large scale
---
Sharding splits your data across several primaries. It is the one move that adds write capacity without limit, and it takes away things you have been using for free: joins across everything, transactions across everything, unique constraints across everything.

Most systems that propose it have a cheaper move left.

```predict
q: OpenAI served millions of queries a second for ChatGPT on PostgreSQL. How many primary instances took the writes for that database?
options: ["One", "About ten", "About a hundred"]
answer: 0
why: One primary with nearly 50 read replicas. They moved write-heavy workloads that split well to other systems, and left the rest.
```

## The order of moves

1. Fix the queries and indexes. Look at total time in `pg_stat_statements`.
2. Buy a bigger machine. It is boring and it works today.
3. [Pool connections](/learn/databases/connections-and-pooling).
4. [Cache, then add read replicas](/learn/databases/replicas-caches-and-staleness).
5. Partition the big tables.
6. Move whole groups of tables to their own databases.
7. Shard.

## Partitioning: one server, smaller pieces

```sql
CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY,
  at timestamptz NOT NULL,
  payload text,
  PRIMARY KEY (id, at)          -- must include the partition column
) PARTITION BY RANGE (at);

CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
```

A query that filters on `at` only reads the matching partitions. Old data leaves with `ALTER TABLE events DETACH PARTITION events_2026_11 CONCURRENTLY` and a `DROP`, with no mass delete to vacuum. Create next month's partition ahead of time, by job, and alert if it is missing.

It does not add write capacity. The documentation's rule of thumb is that it pays once a table is larger than the server's memory.

## Choosing a shard key

A good key is in almost every query, spreads load evenly, and keeps rows that are used together on one shard. A tenant, account or workspace ID often does all three. A timestamp or a counter does not: all new writes land on one shard.

Do the sum on your largest tenant. If one customer is 30% of the traffic, no hash will split them, and you need a plan for that customer.

Queries without the key must ask every shard. These scatter queries get worse with every shard you add.

## Make the move reversible

Create many logical shards on few servers. Notion chose 480 logical shards on 32 databases, a number that divides many ways, and later moved to 96 databases. Figma split tables by domain first, then made the application behave as sharded while the data stayed on one host, so that rollback was a configuration change, and only then moved data. Their first sharded table took about nine months.

Resharding is always the same shape: copy, follow changes until the lag is near zero, verify, pause writes briefly, switch routing, keep a way back.

```size
small: Do not shard. Put a tenant ID on every table now, which costs little and is very expensive to add later.
medium: Partition time-series tables. Split one heavy, self-contained area into its own database when it needs it.
large: Shard when a measured limit is months away and the cheaper moves are done. Prefer a proven routing layer over writing your own.
```

## Where it still bites

Schema changes now run on every shard and can fail on some. A unique email address across shards needs a separate place to claim it. Reports that joined everything need a different home. Backups must restore shards to a consistent enough moment, or your application must tolerate that they are not.

## When to ignore the order

If you know from the first day that writes will exceed one machine and tenants never touch each other, choose a sharded design or a distributed database early. Argue it with numbers, as in [shard it or not](/incidents/shard-it-or-not).
