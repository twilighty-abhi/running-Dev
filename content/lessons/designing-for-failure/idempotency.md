---
title: A request that timed out may have worked, so make the second one harmless
summary: Design writes so that a repeat does nothing new, with a key from the caller and one transaction.
level: design
minutes: 9
verified: 2026-12-31
terms: [idempotency, idempotency key, exactly once, deduplication]
models: [follow-one-request]
check:
  - q: A payment call times out and the client retries. What must be true for the retry to be safe?
    options: ["The timeout is long enough", "The server recognises it as the same request and does not charge again", "The client waits with jitter before retrying", "The payment API returns an error on the second call"]
    answer: 1
    why: The client cannot know whether the first charge happened. Only the server can tell that this is the same intent and answer without repeating the effect.
  - q: You store the idempotency key in Redis, then insert the order in PostgreSQL. The process dies between the two. What does the retry see?
    options: ["A completed order", "A key that says done, and no order", "Two orders", "A database deadlock"]
    answer: 1
    why: The two writes are not atomic. The record of the request and its effect must commit together or not at all.
  - q: A client reuses a key with a different amount. What should the server do?
    options: ["Return the first response", "Apply the new amount", "Reject it as a mismatch", "Treat it as a new request"]
    answer: 2
    why: The same key means the same intent. Different parameters mean a client bug, and returning the old success would hide it.
sources:
  - title: "Amazon Builders' Library: Making retries safe with idempotent APIs"
    url: https://builder.aws.com/content/3Ev0BENTyBr0XxzRk5FDZzgNYos/making-retries-safe-with-idempotent-apis
    note: Caller-provided identifiers, one atomic operation, equivalent responses, parameter mismatch
  - title: "Stripe API: Idempotent requests"
    url: https://docs.stripe.com/api/idempotent_requests
    note: How a public payment API stores results, compares parameters and expires keys
  - title: "IETF draft: The Idempotency-Key HTTP Header Field"
    url: https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
    note: The header is still an Internet-Draft
---
When a write times out you learn one thing: you did not get an answer. The order may exist. The money may have moved. If you retry, you risk doing it twice. If you do not, you risk not doing it at all.

The way out is to make doing it twice mean the same as doing it once.

```predict
q: A phone loses signal just after sending "pay for order 8127". The app retries with a fresh request. The server has no way to link the two. What happens if the first one arrived?
options: ["The database refuses the duplicate", "The customer is charged twice", "The network drops the second copy", "The retry is ignored because it is a retry"]
answer: 1
why: Nothing on the path knows the two requests are one intent. A retry looks exactly like a second purchase unless you give it a name.
```

## The caller names the intent

The client makes a random key, a UUID, when the user decides to do something, and sends the same key on every attempt. Not one key per attempt. The server cannot invent it, because only the caller knows whether two identical requests are a retry or two lunches.

Do not use a hash of the body as the key. Two identical orders can both be real.

## Record and effect in one transaction

The server writes down the key and does the work as one atomic step. A unique constraint settles the race between two copies arriving together:

```sql
CREATE TABLE request_keys (
  account_id   bigint      NOT NULL,
  key          uuid        NOT NULL,
  request_hash text        NOT NULL,
  response     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, key)
);

BEGIN;
INSERT INTO request_keys (account_id, key, request_hash)
VALUES (42, '6f1c2a3e-8a7b-4a51-9d0c-1f2e3d4c5b6a', 'sha256:9b1d')
ON CONFLICT DO NOTHING;
-- 1 row: create the order, save the response, COMMIT.
-- 0 rows: ROLLBACK, read the stored row, and compare the hash.
ROLLBACK;
```

If the hash differs, reject the call: the client reused a key for something else. If it matches and there is a response, send that response again. The caller gets the same success, not "already exists", which it could not tell apart from a real conflict.

## When the effect is somewhere else

A card charge cannot join your transaction. So commit your intent first ("charging order 8127"), then call the provider with a key you derive from that row. If you crash, a sweeper finds the unfinished row and asks again with the same key, and the provider answers with what it did. Stripe saves the first result for a key, including a 500, and may remove keys after 24 hours, so your recovery must run well inside that.

The same applies to queues. Most deliver a message at least once, so the consumer records the message ID in the same transaction as its effect. People call the result exactly once. What you have is at least once delivery and an effect that only happens once.

```size
small: A unique constraint on a natural key, such as one payment row per order, stops most doubles. Add it today.
medium: An idempotency key on every write that costs money or sends something, stored with its response.
large: One shared library for keys so every service behaves alike, expiry by partition, and alerts on keys stuck without a response.
```

## Where it still bites

Keys expire, and a client that retries after the expiry creates a second effect. Keep them longer than the longest retry you allow, including a queue that redelivers after a weekend. A check outside the transaction, "select, then insert", passes every test and fails under load. And email, SMS and printers have no undo and often no key, so send them from the committed row and accept that a rare duplicate message is cheaper than a lost one.

## When you can skip it

Reads, and writes that set a value rather than change it, are already safe. "Set the address to X" can run ten times. "Add 10 to the balance" cannot.
