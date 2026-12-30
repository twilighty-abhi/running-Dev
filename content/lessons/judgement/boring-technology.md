---
title: You get about three new things, so choose them on purpose
summary: Count what each component costs to run, keep a budget, and save novelty for what sets you apart.
level: design
minutes: 8
verified: 2026-12-31
terms: [boring technology, innovation token, operational cost, complexity budget, accidental complexity]
models: [count-the-pagers, smallest-version]
check:
  - q: A team running Postgres needs a small work queue and proposes a new broker. What should happen first?
    options: ["Benchmark three brokers", "Try to do it with Postgres first", "Adopt the most popular broker", "Ask the vendor for a demo"]
    answer: 1
    why: If the existing stack can do it, the new system adds operations for nothing. If it cannot, the written reason is what justifies the addition.
  - q: Why is a mature database often the safer choice than a newer one that benchmarks faster?
    options: ["It is always faster", "Its failures are well known", "It needs no backups", "It costs less to license"]
    answer: 1
    why: With old tools someone has already met your failure and described it. With new ones you may be the first, at night.
  - q: Which spends a new component's cost most wisely?
    options: ["A custom deploy tool to avoid learning an existing one", "A new language for one internal script", "A vector index, in a product whose value is search over documents", "A second database because one engineer likes it"]
    answer: 2
    why: Spend novelty where it is the thing customers pay for. The other three add running cost with nothing a customer would notice.
sources:
  - title: "Dan McKinley: Choose Boring Technology"
    url: https://mcfunley.com/choose-boring-technology
    note: Innovation tokens, unknown unknowns and the cost of operating a choice
  - title: "Instagram Engineering: What Powers Instagram (archived)"
    url: https://web.archive.org/web/20221225011955/https://instagram-engineering.com/what-powers-instagram-hundreds-of-instances-dozens-of-technologies-adf2e22da2ad
    note: A small team preferring proven technology, while still running many machines
  - title: "Istio: Introducing istiod (2020)"
    url: https://istio.io/latest/blog/2020/istiod/
    note: A project merging its own control plane to cut operating cost
---
Dan McKinley's idea is that a company gets about three innovation tokens. Writing your service in an unfamiliar language spends one. So does a young database. The number is not science. The limit is real: there is only so much that a team can understand well enough to fix in a hurry.

"Boring" does not mean bad. It means the capabilities are well understood and, more usefully, so are the failures.

```predict
q: A team of four adds a second database type because it fits one feature slightly better. Where does most of the cost appear?
options: ["In writing the first queries", "In running two systems", "In licence fees", "In the extra network hop"]
answer: 1
why: The first queries are quick. Every operational task now exists twice, for years, and the second one gets less practice.
```

## What a component costs

For any new box, someone has to do each of these:

- Patch and upgrade it.
- Back it up, and prove the restore.
- Watch it, and decide what pages.
- Secure it and control who gets in.
- Know how much capacity it has left.
- Teach it to the next person.

None of that shows on the invoice. A managed service takes some of it away, though not the part where you understand why your own requests are slow.

## Keep a count

A crude score makes the trade visible. Our own weights, to adjust as you like:

| Thing | Points |
|---|---|
| Each thing you deploy | 1 |
| Each language or runtime | 1 |
| Each stateful system: database, broker, persistent cache | 2 |
| Each cluster or control plane you run yourself | 3 |

Two services, one language, one database: 5. Eight services, three languages, a database, a broker, a search cluster and your own Kubernetes: 20. Divide by the people who can be on call. If the number per person climbs every quarter, something should be removed before anything is added.

McKinley suggests an exercise before any addition: work out how you would solve the problem with what you already run, and write down what makes that too expensive. Often the honest answer is that nothing does.

Removal counts too. Istio's control plane was several services. In version 1.5 the project merged them into one binary, `istiod`, because one team installed and ran them all and they were released together. The split cost users effort and bought them little.

```size
small: One language, one database, managed where possible. A score in single digits.
medium: Add only what a measured need requires, and write the owner's name beside it.
large: Publish a short list of supported technology that teams get help with. Others are allowed, and their owners carry the pager for them.
```

## Where it bites

Boring can become an excuse to never learn. A tool that was standard ten years ago may now be unpatched and hard to hire for, which is the risky kind of boring.

Forcing a tool to do a job it is poor at also costs. McKinley's own examples include keeping a search engine because writing faceted search in application code was not practical. Instagram's 2011 list of technology was long, for a three-engineer team, and their principle was still to go with proven and solid choices where they could. Few does not mean one.

## When to ignore this lesson

Spend freely where the novelty is your product. And in a lab or a spike that will be thrown away, try the shiny thing. That is how you learn which of your next three it should be.
