---
title: A few choices must be right before the first customer
summary: Spot the decisions that cost a data migration to change later, and take the cheap version of each now.
level: design
minutes: 10
verified: 2026-12-31
applies: PostgreSQL 18
terms: [data model, UUID, tenancy, tenant ID, idempotency, backups, API versioning, integer overflow]
models: [one-way-door, smallest-version]
check:
  - q: An orders table uses a 32-bit integer ID and takes 200 new rows a second. About how long until it runs out?
    options: ["About 4 months", "About 10 years", "About 3 days", "About 100 years"]
    answer: 0
    why: A signed 32-bit column stops at 2,147,483,647. Divided by 200 a second that is about 10.7 million seconds, or 124 days.
  - q: A payment request times out and the phone app sends it again. What stops the customer being charged twice?
    options: ["A longer timeout", "A stored key sent with the request", "A faster database", "Retrying only once"]
    answer: 1
    why: The first request may have succeeded with the reply lost. A stored key lets the server recognise the repeat. A timeout or a retry limit cannot know that.
  - q: Which of these is the safest to leave for later?
    options: ["Which customer owns each row", "How money is stored", "A cache for the product list", "Backups that have been restored once"]
    answer: 2
    why: A cache can be added in an afternoon with no change to stored data. The others are about data that already exists by the time you notice.
sources:
  - title: "Signal v. Noise: Postmortem on the read-only outage of Basecamp (2018)"
    url: https://signalvnoise.com/svn3/postmortem-on-the-read-only-outage-of-basecamp-on-november-9th-2018/
    note: A 32-bit ID running out, and almost five hours in read-only mode
  - title: "PostgreSQL 18 documentation: UUID functions"
    url: https://www.postgresql.org/docs/18/functions-uuid.html
    note: The built-in uuidv7 function
  - title: "Stripe API reference: Idempotent requests"
    url: https://docs.stripe.com/api/idempotent_requests
    note: How an idempotency key makes a repeated request safe
  - title: "Notion: Herding elephants, lessons from sharding Postgres"
    url: https://www.notion.com/blog/sharding-postgres-at-notion
    note: Workspace ID as the shard key, years after the start
  - title: "Hyrum's Law"
    url: https://www.hyrumslaw.com/
    note: Why clients come to depend on behaviour you never promised
---
"We can change it later" is true of most code. It is false for the things your data and your clients are shaped by. Get those wrong and the fix is a migration with a plan, a maintenance window and a way back.

The test is one question. If this is wrong, do I change some code, or do I change every row and every client?

```predict
q: A young product stores activity in a table with a 32-bit ID. The app is popular and healthy for years. What does it look like when the IDs run out?
options: ["Queries slowly get slower", "Every action that records activity fails at once", "Old rows are overwritten", "The database grows the column itself"]
answer: 1
why: This happened to Basecamp 3 in November 2018. The events table hit 2,147,483,647, and the product was read-only for almost five hours.
```

## The list

| Decide now | The cheap version |
|---|---|
| ID type | `bigint` or UUIDv7 |
| Who owns each row | A `tenant_id` column, if you serve organisations |
| Money and time | Integers in the smallest currency unit, `timestamptz` |
| Rules the data obeys | Foreign keys, unique and not-null constraints |
| Repeated requests | A stored key on every write that costs money or sends something |
| Sign-in | A proven library or provider, permission checks in one place |
| Backups | Automatic, kept elsewhere, restored once by you |
| Where state lives | Sessions and uploaded files outside the app process |

Most of it is a few lines:

```sql
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  tenant_id uuid NOT NULL REFERENCES tenants (id),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency char(3) NOT NULL,
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key)
);
```

`uuidv7()` is built in from PostgreSQL 18. Its values are ordered by time, which indexes like, and it also means anyone holding an ID can read roughly when the row was made. Use a random ID where that matters.

## Why these and not others

Basecamp's case shows the shape. Widening a column is trivial on an empty table. On a huge, busy one it is a project, and theirs was already under way when time ran out.

A tenant column is the same. Added at the start, it costs one column. Added later, it means touching every table and every query, and checking that no report now shows one customer another's data. It is also the natural key if you ever have to shard: Notion split their database by workspace ID, which each workspace already had.

An idempotency key matters the first time a phone loses signal after you took the money. The client cannot know whether the first try worked, so it asks again with the same key, and the server answers with the first result instead of doing it twice. [More on that](/learn/designing-for-failure/idempotency).

APIs are the other trap. Hyrum's law says that with enough users, every behaviour you can observe will be relied on. Old mobile apps live for years, so add fields and endpoints, and do not change what existing ones mean.

```size
small: Take all of the list that applies. It is a day of work now, and almost none of it costs anything to run.
medium: Audit what you have. Check the type of every ID and how full it is, and restore a backup to a fresh machine with a clock running.
large: Changes to these are now migrations. Plan them as [expand and contract](/learn/databases/expand-and-contract), and keep old and new working until the last reader has moved.
```

## Where it bites

This list can grow into an excuse. "We might need it" turns tenancy into a permissions engine and IDs into a distributed ID service. Take the column, not the platform.

Constraints also bite bad data you already have. Adding a unique constraint to a table with duplicates fails, and the cleanup is the real work. That is a reason to add it early.

## When to ignore this lesson

A prototype that will be deleted can use whatever is fastest to type. Be honest about "will be deleted". Prototypes with real users tend to stay.

A tool for one team with no customers does not need tenants. Backups it still needs, as soon as anyone would be sad to lose what is in it.
