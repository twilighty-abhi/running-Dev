---
title: A search index behind a model is a database, with freshness, deletes and migrations
summary: Operate retrieval as a data pipeline, with targets for freshness and recall and a safe way to rebuild.
level: operate
minutes: 9
verified: 2026-12-31
applies: pgvector
terms: [RAG, embedding, vector index, chunk, recall, HNSW]
models: [undo-first, make-it-visible]
check:
  - q: You change the embedding model. What happens to the vectors already stored?
    options: ["They still work, since vectors are just numbers", "They must all be recomputed, because the two models' numbers are not comparable", "They are converted automatically", "Only new ones need it"]
    answer: 1
    why: Each embedding model has its own space. Build a second index and switch when it passes.
  - q: An approximate index returns results quickly. What can silently get worse?
    options: ["Recall, the share of the true nearest matches it finds", "The HTTP status", "The disk format", "The weights of the model being served"]
    answer: 0
    why: It returns something plausible even when it misses the best passage. Compare with exact search on a sample.
  - q: A user may only see their department's documents. Where is that enforced?
    options: ["In the system prompt, as a firm rule", "In the retrieval query, before text reaches the model", "In the chat window", "In the model's training"]
    answer: 1
    why: Once a passage is in the prompt, the model can repeat it. Instructions are not access control.
sources:
  - title: "pgvector README"
    url: https://github.com/pgvector/pgvector/blob/master/README.md
    note: Exact and approximate search, HNSW and IVFFlat trade-offs, recall
  - title: "OWASP Top 10 for LLM applications, 2026 edition (summary)"
    url: https://cloudsecurityalliance.org/blog/2026/10/21/the-owasp-top-10-for-llm-applications-2026-what-changed-and-why-it-matters
    note: Risks to retrieval systems and containing consequences
---
**RAG** (retrieval augmented generation) means: find relevant text first, then put it in the prompt. The model part gets the attention. The part that breaks in production is the finding.

The pipeline is: collect documents, cut them into **chunks** (passages), turn each into an **embedding** (a list of numbers that places similar meanings close together), store them in a **vector index**, and at question time fetch the nearest and hand them to the model.

```predict
q: The policy changed on Monday. On Friday the assistant still quotes the old one, confidently. Where is the fault most likely?
options: ["The model forgot", "The index was never updated, or still holds both versions", "The GPU is overheating and slowing down", "The temperature setting"]
answer: 1
why: The model repeats what it is given. An ingestion job that failed quietly, or kept the old chunks, gives it old text.
```

## Freshness is a target

State it: a changed document is searchable within an hour, a deleted one is gone within the same hour. Then measure the age of the oldest unprocessed change and alert on it. Make ingestion idempotent (running it twice does no harm) by keying chunks on document ID and version, and delete a document's old chunks in the same step that adds new ones.

Deletion requests reach further than the source: the index, any answer cache, logs of prompts, and backups.

## Start with the database you run

Postgres with the pgvector extension stores vectors beside your rows, so permissions, joins and backups work as before. By default it searches exactly, which finds every true match and gets slower as rows grow. An **HNSW** index is approximate and fast, with more memory and slower builds; **IVFFlat** builds faster and uses less memory with weaker query performance.

```sql
CREATE INDEX CONCURRENTLY ON chunks
  USING hnsw (embedding vector_cosine_ops);
```

Filtering needs care: an approximate index can return fewer rows than asked once a permission filter is applied. Test with your most restricted user.

## Changing the embedding model

This is a schema migration. Add the new vectors alongside the old, backfill, write both, compare on a set of known questions, switch reads, keep the old column until you trust the new one. It is [expand and contract](/learn/databases/expand-and-contract) again, and re-embedding costs real money for a large set, so work it out first.

## Test retrieval on its own

Keep 50 to 200 questions with the document that should answer each. Measure how often it appears in the top results. When an answer is wrong, this tells you whether search missed it or the model misread it. Those have different fixes.

```size
small: Paste the few relevant pages into the prompt, or use your database's text search.
medium: pgvector or your search engine, a scheduled ingestion job with a freshness alert, and a retrieval test set in CI.
large: A dedicated pipeline with versioned indexes, rebuilds rehearsed like restores, and a separate vector store only if scale or filtering forces it.
```

## Where it bites

Recall decays while every dashboard stays green, as data grows past the settings chosen at the start.

Retrieved text is untrusted input. A document containing instructions can steer the model; see [securing model systems](/learn/model-serving/securing-model-systems).

A rebuild can take hours. If the index is lost, know how long it takes to rebuild from source, and whether a backup is quicker.

## When to skip it

If all your documents fit comfortably in the prompt, send them and use prefix caching. If users search for exact names, codes or error messages, ordinary text search does better and costs less to run. Add vectors when real questions use different words from your documents.
