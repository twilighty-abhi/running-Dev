---
title: Every system you run needs something that must start before it does
summary: Write the bootstrap order, find the circles in it, and keep a small seed outside the estate that breaks each one.
level: expert
minutes: 10
verified: 2026-12-31
terms: [bootstrap, circular dependency, break-glass, seed, offline pack, cold start]
models: [follow-one-request, static-stability]
check:
  - q: The secrets vault runs on the cluster, and the cluster needs a secret from the vault to start. What breaks the circle?
    options: ["A second replica of the vault", "A bigger cluster", "A sealed copy of that one secret held outside both", "A faster restart policy"]
    answer: 2
    why: Replicas share the circle. A seed stored outside gives one of the two something to start from.
  - q: Your recovery runbook is in the company wiki, which signs people in through your identity provider. When does this hurt?
    options: ["During an identity outage, when the runbook is most needed", "Only during a region outage", "Never, if the wiki is hosted by a vendor", "Only if the wiki has no search"]
    answer: 0
    why: A vendor can host the pages and still be unreachable to you, because sign-in is the thing that failed.
  - q: What is the only proof that infrastructure code can rebuild production?
    options: ["A clean plan that shows no changes", "Passing every linter and policy check", "Building an empty environment from it", "A careful review by two engineers"]
    answer: 2
    why: A clean plan compares code with what already exists. It never asks whether the code could create it from nothing.
sources:
  - title: "Meta Engineering: More details about the October 4 outage"
    url: https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/
    note: Internal tools and out-of-band access lost with the network, and slow physical entry
  - title: "Wired: The untold story of NotPetya"
    url: https://www.wired.com/story/notpetya-cyberattack-ukraine-russia-code-crashed-the-world/
    note: Maersk's domain controllers, and the one that survived because of a power cut
  - title: "PwC: Conti cyber attack on the HSE, post incident review"
    url: https://about.hse.ie/api/v2/download-file/file_based_publications/conti_cyber_attack_on_the_hse_full_report.pdf
    note: No offline documentation and no pre-agreed out-of-band channel
---
Restoring a system assumes the things around it are there: somewhere to run, a way to sign in, a name that resolves. Lose enough at once and each of those is waiting for another. The order you start things in is a design, and you either drew it beforehand or you discover it at night.

```predict
q: In October 2021 a command took down Facebook's backbone network. Why did the engineers not simply connect and undo it?
options: ["The command had deleted the configuration backups", "Their remote access and many internal tools depended on what had just gone", "The on-call engineers were not permitted to", "The fix had to be approved by a regulator"]
answer: 1
why: Meta reports that primary and out-of-band network access were down and that losing DNS broke many internal tools. People had to go into the data centres, which were built to be hard to get into.
```

## An order to start from

Adapt this. The point is that it is written down.

1. People and a channel outside your own systems.
2. Root access to cloud or hardware, and the domain registrar.
3. Network and DNS.
4. Identity.
5. Keys and secrets.
6. Source code and the artifact registry.
7. Infrastructure state, and a machine to run it from.
8. Platform: cluster, delivery, monitoring.
9. Data, restored and checked.
10. Services by tier, then traffic, in steps.

Open traffic gradually. Caches are cold, queues are full and every client retries at once.

## Hunting circles

For each step, ask what it needs, and whether any of that appears later in the list. The usual finds:

- The vault runs on the cluster that needs the vault.
- Git and the image registry run inside the cluster they are needed to rebuild.
- The password manager signs in through single sign-on.
- The VPN authenticates against a directory that is only reachable over the VPN.
- The incident chat shares an identity system with production.
- Monitoring that would show recovery depends on the service being recovered.

Break each with a **seed**: a small, separately held way to begin. An offline unseal key. A few images mirrored outside. A local administrator account on network gear. A plain script that builds a first runner.

## Break-glass

Keep two emergency administrator accounts that do not use single sign-on, with hardware keys held by two people, an alert on every use and a login test each quarter. Cover the cloud root, the registrar, DNS, the identity provider and the backup account.

Keep an offline pack as well, printed or on an encrypted drive: contacts, the recovery order, restore commands, network diagrams, supplier support numbers and contract identifiers. The HSE had no offline copies of key IT documents and no tested channel outside its own systems, and its review counts both against the speed of the response.

## Do not rely on luck

Maersk had backups of almost all its servers after NotPetya in 2017, and could not find one for its domain controllers, the servers that say who may access what. About 150 of them copied each other, and the malware wiped every one it reached. One, in Ghana, had been knocked offline by a power cut. Staff relayed its disk by air to Britain, by way of Nigeria.

Copies that sync with each other are one copy for this purpose.

## Infrastructure code is necessary and partial

It recreates resources, not data. It misses what was clicked by hand. It needs its state, providers, modules, credentials and the cloud's own control plane. Some things come back with new names or addresses that partners had allowed by the old ones. The [rebuild story](/stories/back-from-nothing) walks through one.

```size
small: A README that takes an empty account to a running app, recovery codes printed, and one other person who has tried the steps.
medium: A written order, break-glass pair, offline pack, and a yearly rebuild of one environment from code, timed.
large: A dependency graph generated from the running estate, circles found by test, tier 0 able to start with nothing else, and a rebuild exercise that includes identity.
```

## Where it still bites

Circles grow back. A new convenience, such as fetching a secret at boot from a service in the same cluster, closes one quietly. Only a rebuild finds it. Hardening slows recovery too: Meta said as much, and judged the trade worth it.

## When to skip it

If you run on one managed platform with a repository and a database, your bootstrap order is three lines. Write the three lines and check you can get into the account without your laptop.
