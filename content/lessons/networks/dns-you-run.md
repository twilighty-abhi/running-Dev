---
title: Run your own resolver, and think twice before running your public DNS
summary: Split the two jobs of a DNS server, set TTLs by how soon a record might move, and decide on split horizon and DNSSEC knowing how each fails.
level: design
minutes: 10
verified: 2026-12-31
terms: [authoritative, recursive resolver, split horizon, TTL, DNSSEC, home.arpa, Unbound]
models: [blast-radius, one-way-door]
check:
  - q: You will move a service next Friday. Its record has a TTL of 86400. When should you lower the TTL?
    options: ["At the moment of the move", "At least a day before the move", "Ten minutes before the move", "After the move, to speed it up"]
    answer: 1
    why: Resolvers may hold the old record, with the old TTL, for up to 24 hours. The low value only takes effect for answers fetched after you set it.
  - q: A zone's DNSSEC signatures are broken. What do users behind validating resolvers see?
    options: ["An unsigned answer that still works", "No answer, only a resolution error", "A certificate warning in the browser", "Slower answers from a fallback server"]
    answer: 1
    why: A validating resolver treats bad signatures as forgery and returns an error. There is no soft fallback.
  - q: Why is a resolver that answers anyone on the internet a problem?
    options: ["It caches private names", "It helps attackers flood others", "It breaks DNSSEC", "It doubles your TTLs"]
    answer: 1
    why: An attacker sends small queries with the victim's address as the source, and your resolver sends large answers to the victim.
sources:
  - title: "DENIC: Analysis of the DNS outage on 5 May 2026"
    url: https://blog.denic.de/en/analysis-of-the-dns-outage-on-5-may-2026/
    note: A signing fault that broke .de for about three hours, and alerts that were not processed
  - title: "Unbound: unbound.conf manual"
    url: https://unbound.docs.nlnetlabs.nl/en/latest/manpages/unbound.conf.html
    note: access-control, local-zone, stub-zone and private-address
  - title: "RFC 5358: Preventing use of recursive nameservers in reflector attacks"
    url: https://www.rfc-editor.org/rfc/rfc5358
    note: Why recursion must be limited to your own clients
  - title: "RFC 8375: Special-use domain home.arpa"
    url: https://www.rfc-editor.org/rfc/rfc8375
    note: A name reserved for home networks
  - title: "ICANN board resolution reserving .INTERNAL"
    url: https://www.icann.org/en/board-activities-and-meetings/materials/approved-resolutions-special-meeting-of-the-icann-board-29-07-2024-en
    note: .internal will never be delegated publicly
---
"DNS server" is two different jobs. A **recursive resolver** finds answers for your own machines and caches them. An **authoritative server** publishes your zones to the world. They have different users and different risks, so they belong in different processes.

Run the resolver yourself: it is small, it teaches you a lot, and you control it. Buy the public authoritative service: a provider with many sites absorbs floods you cannot, and stays up when your building does not.

```predict
q: Your office loses its internet line. You run your own resolver and your public zone is hosted by a provider. What can staff still resolve?
options: ["Everything, because the resolver is local", "Local names and anything still cached", "Nothing at all"]
answer: 1
why: The resolver answers its own local zones and cached records. Anything else needs the outside.
```

## A resolver with a split view

**Split horizon** means inside and outside clients get different answers for a name. It solves [hairpin](/learn/networks/nat-and-cgnat) problems and keeps private addresses out of public DNS.

```text title="/etc/unbound/unbound.conf.d/office.conf"
server:
    interface: 10.20.20.2
    access-control: 10.20.0.0/16 allow
    access-control: 0.0.0.0/0 refuse

    # Names that exist only inside
    local-zone: "int.example.com." static
    local-data: "git.int.example.com. 300 IN A 10.20.20.10"
    local-data: "nas.int.example.com. 300 IN A 10.20.30.5"

    # Refuse public names that point at private addresses
    private-address: 10.0.0.0/8
    private-address: 192.168.0.0/16
    private-domain: "int.example.com"
```

Check it with `unbound-checkconf`, then ask it directly: `dig @10.20.20.2 git.int.example.com`.

Put the inside names under a subdomain you own, or `home.arpa` at home, or `.internal`, which ICANN has reserved for private use. Do not invent a top level name, and leave `.local` to multicast DNS. A subdomain of your real domain lets you get [public certificates](/learn/networks/certificates-that-renew) for it.

Keep split views narrow. The more names differ between inside and outside, the more often something works on the VPN and nowhere else.

## TTL by intention

| Record | TTL | Because |
|---|---|---|
| Anything you may fail over | 60 to 300 s | You want it to move |
| Ordinary web and API names | 1 hour | Cheap and rarely wrong |
| NS, MX, records that never move | 1 day | Survives short outages of your name service |

Before a planned move, lower the TTL at least one old TTL ahead, move, check, then raise it again. Failover timing and clients that ignore TTLs are covered in [DNS as infrastructure](/learn/designing-for-failure/dns-as-infrastructure).

## Two resolvers, two places

A single resolver takes every name with it. Run two on separate hardware and hand out both. Clients do not fail over cleanly, so a dead first resolver still costs seconds per lookup: monitor each one by address.

## DNSSEC has no half failure

DNSSEC signs records so a resolver can reject forged ones. It hides nothing. When the signatures are wrong, validating resolvers refuse to answer at all.

On 5 May 2026 the operator of `.de` deployed a new signing system with a fault: it made three different keys where it should have made one, and published only one. About a third of signatures could be verified. Names under `.de` failed for roughly three hours, including names that did not use DNSSEC themselves. DENIC reports that its monitoring detected the fault and the notifications were not processed.

So sign your zone only if your provider automates signing and key rollover, something outside validates the zone and pages a person, and you know how to remove the record at your registrar, and how long that takes to take effect.

```size
small: The router's resolver, public DNS at a good provider, the registrar account locked down and set to renew.
medium: Two Unbound resolvers, a narrow split view, public zone kept as code and applied by CI.
large: Resolver fleets close to clients, authoritative service from two providers if a name outage would end the business, and external validation alerts per zone.
```

## Where it still bites

Devices bring their own resolvers. A browser using DNS over HTTPS skips your split view, and the internal name "does not exist". Know which of your clients do this.

Two authoritative providers sound safe, but with DNSSEC they must cooperate on keys, and records that only one supports will drift.

## When to ignore the advice and run authoritative servers

Run your own if DNS is your product, a rule requires it, or you must serve zones with no outside connection. Then use at least two servers in different networks, and never let the same box be an open resolver.
