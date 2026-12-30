---
title: BGP believes what it is told, so your filters are the safety system
summary: Know how routes are chosen, how a leak happens, what RPKI does and does not stop, and the few controls every speaker needs.
level: expert
minutes: 11
verified: 2026-12-31
applies: FRRouting 10
terms: [BGP, autonomous system, ASN, route leak, hijack, RPKI, ROA, ASPA, anycast, prefix filter]
models: [blast-radius, what-changed]
check:
  - q: You announce 203.0.113.0/24. Another network announces 203.0.113.0/25. Where does traffic for 203.0.113.10 go?
    options: ["To you, you announced first", "To the /25, wherever it is accepted", "Half to each", "To the shorter AS path"]
    answer: 1
    why: The longest matching prefix wins before any BGP attribute is compared. That is why more specific leaks and hijacks are so effective.
  - q: Your upstream learns your prefix from a customer of theirs, who got it from another provider and passed it on. The origin AS is still yours. What does RPKI origin validation say?
    options: ["Invalid", "Valid", "Unknown, and the route is dropped", "Nothing is checked for customers"]
    answer: 1
    why: Origin validation checks only who originates the prefix. A leak keeps the right origin, so it passes. Stopping it needs policy, roles or path validation.
  - q: A customer's session suddenly offers 40,000 prefixes instead of the usual 12. Which control acts?
    options: ["A maximum prefix limit on the session", "A shorter keepalive timer", "A lower local preference", "A longer AS path"]
    answer: 0
    why: The limit drops the session when the count is exceeded. It is blunt, and far better than accepting the table.
sources:
  - title: "Cloudflare: Route leak incident on January 22, 2026"
    url: https://blog.cloudflare.com/route-leak-incident-january-22-2026/
    note: An automation change that exported internal routes for 25 minutes
  - title: "Cloudflare: How Verizon and a BGP optimizer knocked large parts of the internet offline"
    url: https://blog.cloudflare.com/how-verizon-and-a-bgp-optimizer-knocked-large-parts-of-the-internet-offline-today/
    note: Leaked more specific routes and the missing filters, June 2019
  - title: "RFC 8212: Default external BGP route propagation behavior without policies"
    url: https://www.rfc-editor.org/rfc/rfc8212
    note: No policy means nothing is accepted or announced
  - title: "RFC 6811: BGP prefix origin validation"
    url: https://www.rfc-editor.org/rfc/rfc6811
    note: Valid, invalid and not found
  - title: "RFC 9234: Route leak prevention using roles"
    url: https://www.rfc-editor.org/rfc/rfc9234
    note: Roles and the Only to Customer attribute
  - title: "RFC 9319: The use of maxLength in RPKI"
    url: https://www.rfc-editor.org/rfc/rfc9319
    note: Why loose maxLength values invite hijacks
  - title: "IETF draft: ASPA-based AS_PATH verification"
    url: https://datatracker.ietf.org/doc/draft-ietf-sidrops-aspa-verification/
    note: Still an Internet-Draft in December 2026
  - title: "FRRouting: BGP"
    url: https://docs.frrouting.org/en/latest/bgp.html
    note: ebgp-requires-policy, maximum-prefix and local-role
---
The internet's networks tell each other what they can reach with BGP, and mostly take each other's word for it. A network that says "send that here" is believed unless somebody wrote a filter.

You need BGP when you have two providers and your own addresses, when your servers announce service addresses to your own switches, or when a cloud's private link demands it. Below that, a default route is better.

```predict
q: A small network passes one provider's routes on to a second provider by mistake, and they are accepted. What happens to traffic?
options: ["Nothing, providers ignore customers", "Some of the internet starts routing through the small network", "The small network loses its own connection only"]
answer: 1
why: Providers usually prefer routes from customers, because customers pay. A leaked path can beat the real one and pull traffic into a link that cannot carry it.
```

## How a route is chosen

Each network is an **autonomous system** with a number. A route is a prefix plus the list of networks it passed through.

The longest matching prefix wins first. Among equal prefixes, your own policy (local preference) comes before path length. So you control outbound traffic well, and can only suggest how others reach you.

## Leaks and hijacks

A **hijack** announces space the announcer has no right to. A **leak** passes real routes further than agreed.

In June 2019 a BGP "optimiser" at a small network split prefixes into more specific ones. A customer passed them to Verizon, which accepted them. Cloudflare reports losing about 15% of its global traffic at the worst point.

In January 2026 Cloudflare leaked routes itself. An automated change removed prefix lists from an export policy in Miami, and the remaining condition also matched internal routes. The leak lasted 25 minutes and congested its own backbone. A removed filter is a risky change, even when it looks like tidying.

## The controls

```text title="/etc/frr/frr.conf (one upstream)"
ip prefix-list MINE seq 10 permit 203.0.113.0/24
ip prefix-list DEFAULT seq 10 permit 0.0.0.0/0
!
route-map OUT permit 10
 match ip address prefix-list MINE
route-map IN permit 10
 match ip address prefix-list DEFAULT
!
router bgp 64500
 neighbor 192.0.2.1 remote-as 64496
 neighbor 192.0.2.1 local-role customer
 address-family ipv4 unicast
  network 203.0.113.0/24
  neighbor 192.0.2.1 route-map IN in
  neighbor 192.0.2.1 route-map OUT out
  neighbor 192.0.2.1 maximum-prefix 10
 exit-address-family
```

This router takes only a default route from its provider.

- **Export only what you list.** `OUT` names your prefix, so a learned route can never go back out. FRR's traditional profile refuses eBGP routes without policy, as RFC 8212 asks, but its datacenter profile does not. Check which you have.
- **Limit the count.** Set it a little above what the neighbour normally sends. If you take a full table, the limit must sit above the size of the table and be revisited as it grows.
- **Declare roles** (RFC 9234). Where both sides set them, routes marked "only to customers" cannot be passed back up. Cloudflare calls it the only way, independent of policy, to stop leaks your own network causes.

## RPKI, and its edge

A **ROA** is a signed statement of which network may originate a prefix. Routers that validate can drop announcements that contradict it. Publish ROAs for your space, without a generous `maxLength`, which would let an attacker announce smaller pieces while faking your origin.

Origin validation cannot catch a leak, because the origin is still right. **ASPA**, where a network signs the list of its providers, aims at that. In December 2026 its verification rules are still a draft.

## Anycast

Announce one address from several sites and routing sends each client to one of them, by policy and not by measured speed. It suits DNS and caches. A site that cannot serve must withdraw its route, and that check is dangerous: if every site fails it at once, the address vanishes.

```size
small: No BGP. Use your provider's address and default route.
medium: BGP inside your racks to announce service addresses, or two providers with your own /24, outbound filters first.
large: Filters generated from a source of truth, roles and origin validation on every edge, changes rolled out one router at a time with export checks in CI.
```

## Where it still bites

You cannot filter other people's routers. Watch your prefixes from outside with a public route monitoring service, and have a contact route to your providers that does not depend on your network.

Recovery takes routing time: routes must spread again, and sessions dropped by a limit may need a manual reset.

## When to skip it

One provider, or addresses that belong to your host: there is nothing to multihome. The [route leak story](/stories/a-route-leaks) is still worth ten minutes, because your provider's mistake is your outage.
