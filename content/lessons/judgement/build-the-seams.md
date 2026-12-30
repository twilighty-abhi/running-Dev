---
title: Leave seams, and do not cut until something hurts
summary: Make later splitting cheap with boundaries inside one application, without paying for services now.
level: design
minutes: 9
verified: 2026-12-31
terms: [seam, modular monolith, outbox, strangler fig, module boundary, interface]
models: [smallest-version, one-way-door]
check:
  - q: Orders and billing live in one application. Which habit makes billing easiest to separate later?
    options: ["Billing reads the orders tables directly", "Billing asks the orders module through one interface", "Both share a common model class", "Billing copies the orders code"]
    answer: 1
    why: A direct table read is a hidden dependency that only shows when you try to move. One interface is a list of everything billing needs, ready to become a network call.
  - q: Why write an event to an outbox table instead of publishing it straight after saving an order?
    options: ["It is faster", "The order and the event are saved together or not at all", "It removes the need for a consumer", "It guarantees each event is handled exactly once"]
    answer: 1
    why: Publishing after the commit can fail and lose the event. The outbox shares the transaction. A relay may still send twice, so consumers must cope with repeats.
  - q: You are replacing an old system gradually. What makes the approach safe?
    options: ["Freezing all features until it is done", "Moving one slice of behaviour at a time, with a way back", "Running both systems for every user forever", "Rewriting the database first"]
    answer: 1
    why: Each slice reaches real users early and can be sent back. A freeze and one final switch put all the risk on one day.
sources:
  - title: "Martin Fowler: MonolithFirst"
    url: https://martinfowler.com/bliki/MonolithFirst.html
    note: Why boundaries are hard to get right early, and starting inside one application
  - title: "Shopify Engineering: Under Deconstruction, the state of Shopify's monolith"
    url: https://shopify.engineering/shopify-monolith
    note: What enforcing boundaries in a very large application really takes
  - title: "Martin Fowler: Strangler Fig Application"
    url: https://martinfowler.com/bliki/StranglerFigApplication.html
    note: Gradual replacement, seams and the temporary code it needs
  - title: "PostgreSQL 18 documentation: SELECT, the locking clause"
    url: https://www.postgresql.org/docs/18/sql-select.html
    note: SKIP LOCKED for several consumers of a queue-like table
---
"We will need services one day" may be true. It is not a reason to run them today. It is a reason to keep the code cuttable.

A seam is a place where you could separate two parts later, because they already talk through one narrow opening. It costs a little discipline now and no extra servers.

```predict
q: Two years on, a team tries to move billing into its own service and finds it takes a year. What is the most likely cause?
options: ["The network is too slow", "The language has no good HTTP client", "Other code reads and writes billing's tables directly", "They did not use a message broker from the start"]
answer: 2
why: Code dependencies can be found by a compiler or a search. Shared tables are dependencies that nobody declared, with rules that live in several places.
```

## Four seams worth having

**One owner for each table.** The billing module writes billing tables, and others ask it. This is the seam that matters most, and the one most often skipped.

**One interface for each module.** A small set of functions that other modules call. If it ever becomes a service, those calls are your API, already listed.

**A tenant or customer key on the rows.** It is how data gets divided, if that day comes.

**An outbox for events.** Save the order and the fact that it happened in one transaction, then deliver the fact afterwards.

```sql
BEGIN;
INSERT INTO orders (id, tenant_id, amount_minor) VALUES ($1, $2, $3);
INSERT INTO outbox (topic, payload) VALUES ('order.placed', $4);
COMMIT;

-- a worker takes a batch without blocking other workers
SELECT id, topic, payload FROM outbox
WHERE sent_at IS NULL
ORDER BY id LIMIT 100
FOR UPDATE SKIP LOCKED;
```

The worker sends each row and marks it sent in the same transaction as the select. It can crash after sending and before marking, so receivers must accept a repeat. Today the receiver is a function that emails a receipt. Later it can be a broker, and the code that places orders does not change.

## The boundary has to be checked

A rule that only lives in people's heads lasts until the first deadline. Put it in CI: a linter or a test that fails when one module imports another's internals.

Shopify, whose main application is a Rails monolith of over 2.8 million lines, wrote about how hard this is after the fact. Their first interfaces often added a layer over tangled code, and the dependency graph between components had cycles running through it. Boundaries are cheap to keep and expensive to recover.

## Growing out of a design

When a part does need to leave, move it a slice at a time. Fowler's strangler fig puts a route or one behaviour in the new system, sends real traffic to it, and repeats until the old part is empty. You pay for some temporary glue, and in exchange every step can be undone.

```size
small: One application, folders by business area, one owner per table. No tooling.
medium: Add the import check to CI and the outbox for anything that leaves the request. Keep it one deployable.
large: Extract a part only when its team, its load or its risk differs from the rest. The seam you kept makes that weeks instead of a rewrite.
```

## Where it bites

The boundaries you draw first are often wrong, because you do not yet know the business. That is the argument for seams inside one codebase: moving a function between modules is an afternoon, and between services it is a project.

Interfaces can also be drawn everywhere. Sandi Metz's warning applies: duplication is far cheaper than the wrong abstraction. A seam between two things that always change together is only friction.

## When to ignore this lesson

A small tool that one person can rewrite in a week does not need seams. The rewrite is the seam.
