---
title: DNS failover takes minutes, and some clients never notice it
summary: Set TTLs on purpose, add up the real failover time, and keep a way to recover that does not need the names that just broke.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [DNS, TTL, negative caching, DNS failover, serve stale]
models: [follow-one-request, what-changed]
check:
  - q: A health check runs every 30 seconds, needs 3 failures, and the record's TTL is 60 seconds. Roughly how long until well-behaved new clients use the standby?
    options: ["About 3 seconds", "About 30 seconds", "About 60 seconds", "About 150 seconds"]
    answer: 3
    why: 90 seconds to declare failure plus up to 60 seconds of cached answers. Clients that cache longer, or hold open connections, take longer still.
  - q: You create a missing record that clients have been asking for. Some still get "does not exist". Why?
    options: ["The zone failed to sign the new record", "Resolvers still hold the earlier negative answer", "The new record needs a much higher TTL", "Name servers reload their zones once a day"]
    answer: 1
    why: Failures to find a name are cached too, for a time set by the zone's SOA record. Creating a name early avoids it.
  - q: After a DNS switch, one application keeps talking to the old address for hours. What is the likeliest cause?
    options: ["The TTL was set to zero", "It holds long-lived connections or caches addresses itself", "The new address is in another subnet", "DNS uses UDP"]
    answer: 1
    why: DNS is consulted when a connection is opened. A pool that never reconnects, or a runtime with its own cache, never asks again.
sources:
  - title: "Amazon Route 53: How health is determined"
    url: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html
    note: Failure threshold, default of 3, and how checkers are combined
  - title: "Amazon Route 53: Values for failover records"
    url: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-values-failover.html
    note: A TTL of 60 seconds or less on health-checked records
  - title: "RFC 2308: Negative Caching of DNS Queries"
    url: https://www.rfc-editor.org/rfc/rfc2308.txt
    note: How long "no such name" is remembered
  - title: "RFC 8767: Serving Stale Data to Improve DNS Resiliency"
    url: https://www.rfc-editor.org/rfc/rfc8767.txt
    note: Resolvers may use expired answers when authoritative servers are unreachable
  - title: "Meta Engineering: More details about the October 4 outage"
    url: https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/
    note: Name servers withdrawing themselves, and tools that depended on the same network
  - title: "AWS: Summary of the October 2025 us-east-1 disruption"
    url: https://aws.amazon.com/message/101925/
    note: An empty record for a regional endpoint left by racing automation
  - title: "Java: Networking properties"
    url: https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/net/doc-files/net-properties.html
    note: The runtime's own name cache and its defaults
---
People say "it is always DNS" the way they blame the weather. DNS earns it for three reasons: everything depends on it, its answers are cached in places you do not control, and it is where automation writes down which machines are alive. When that automation is wrong, the whole system believes it.

```predict
q: Your record has a TTL of 60 seconds and you switch it to the standby. When has all traffic moved?
options: ["Within 60 seconds of the change", "Within 5 minutes, without exception", "There is no fixed upper limit", "At once, for every new request"]
answer: 2
why: The TTL says how long a resolver may reuse an answer. It says nothing about application caches or connections already open.
```

## Add up the failover

`time = check interval x failure threshold + TTL + whatever clients do`

With Route 53's standard 30 second interval, its default threshold of 3 and a TTL of 60, that is 150 seconds before the last part. Route 53's documentation asks for 60 seconds or less on records it fails over.

A very low TTL is not free. It means more queries and less time you can survive the name service being unreachable. A reasonable split: 60 seconds for names you may have to move, an hour or more for names that never do. Before a planned migration, lower the TTL at least one old TTL in advance.

## Clients that do not listen

Connection pools resolve once and keep the socket. Runtimes may cache: Java keeps a failed lookup for 10 seconds by default, and how long it keeps a successful one depends on settings you should read, not assume.

So give connections a maximum age, a few minutes, and test failover with your real client. Check what the answer looks like first:

```bash
dig +noall +answer www.example.com
dig +short SOA example.com
```

The first shows the TTL counting down at your resolver. The second ends with the field that, with the SOA's own TTL, limits how long "no such name" is cached.

## When the name system is the outage

In October 2021 a maintenance command took down Facebook's backbone. Its name servers, unable to reach the data centres, withdrew their routes as designed, so they became unreachable while still running. The internal tools used to repair the problem needed those names too.

In October 2025, two copies of DynamoDB's DNS automation raced, and the regional endpoint was left with an empty record that the automation could not repair itself. Names resolved again after manual work, but knock-on failures ran for hours longer.

Both suggest the same checklist. Can you reach your machines and dashboards with DNS broken? Are there addresses written down? Is your recovery tooling in a different domain, with a different provider? Does your DNS automation refuse to publish an empty answer?

```size
small: A managed DNS provider, sane TTLs, the registrar account protected with strong login and auto-renew on.
medium: Health-checked failover records, connection max age, and break-glass access that works without your own domain.
large: DNS automation treated as production code with staged rollout and sanity limits, internal resolvers that serve stale data, and drills with names broken.
```

## Where it still bites

Resolvers that serve stale answers (RFC 8767 allows it) keep you alive when your name servers are down, and keep an old address alive when you wanted it gone. Health checks from many places can disagree during a network split. And changing a record is a control plane action that may be impaired exactly when you need it: see [static stability](/learn/designing-for-failure/static-stability). Running your own servers is covered in [DNS you run](/learn/networks/dns-you-run).

## When not to use DNS for failover

Inside one region, a load balancer or service discovery moves traffic in seconds and you control both ends. Keep DNS for the coarse moves: between regions, or away from a whole site.
