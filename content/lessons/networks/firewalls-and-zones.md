---
title: Deny by default in both directions, because the outbound rule is the one that saves you
summary: Sort machines into a few zones, write the allowed flows down, and filter what leaves as well as what arrives.
level: design
minutes: 11
verified: 2026-12-31
terms: [firewall, zone, DMZ, default deny, egress filtering, segmentation, nftables, stateful]
models: [blast-radius, chestertons-fence]
check:
  - q: A web server in your public zone is taken over. Which rule most limits what happens next?
    options: ["Inbound allows only ports 80 and 443", "Outbound is limited to a short list", "SSH listens on an unusual, secret port", "The firewall answers no ping at all"]
    answer: 1
    why: The attacker already got in through an allowed port. What stops them fetching tools, sending data out or reaching the database server's other ports is the outbound rule.
  - q: A host runs ufw with "deny incoming". A container is started with -p 5432:5432. Is the database reachable from the network?
    options: ["No, ufw blocks all of it", "Yes, Docker goes around ufw", "Only from the same subnet", "Only from clients over IPv6"]
    answer: 1
    why: Docker writes its own NAT and forwarding rules. Publish to 127.0.0.1, or filter in the chain Docker provides for your rules.
  - q: You add a default deny egress NetworkPolicy and every pod stops working. What did you most likely forget?
    options: ["The ingress rules", "An egress rule to the cluster's DNS", "A rule for the kubelet", "A restart of the pods"]
    answer: 1
    why: A default deny of egress also blocks DNS lookups, so nothing can find anything.
sources:
  - title: "nft manual"
    url: https://netfilter.org/projects/nftables/manpage.html
    note: Tables, chains, hooks, policies and connection tracking matches
  - title: "Docker: Packet filtering and firewalls"
    url: https://docs.docker.com/engine/network/packet-filtering-firewalls/
    note: Published ports bypass ufw rules
  - title: "Kubernetes: Network policies"
    url: https://kubernetes.io/docs/concepts/services-networking/network-policies/
    note: Pods are open until selected by a policy; deny-all egress also blocks DNS
  - title: "RFC 4890: Filtering ICMPv6 in firewalls"
    url: https://www.rfc-editor.org/rfc/rfc4890
    note: Which ICMPv6 messages must not be dropped
---
Most firewalls are written to keep strangers out and then allow everything from inside to anywhere. That protects the front door. It does nothing once one inside machine is running somebody else's code, which is the case that hurts.

Write both directions. Deny by default, allow by name, and keep the list short enough to read.

```predict
q: A server only ever answers requests, installs updates and resolves names. How many outbound destinations does it need?
options: ["Any, since outbound traffic is safe", "A handful you can list", "None, since replies are not outbound"]
answer: 1
why: Replies to inbound connections are covered by connection tracking. What it starts itself is DNS, time, package mirrors, its database and your log collector.
```

## Zones before rules

A **zone** is a group of machines that may be trusted the same way. Five are plenty:

| Zone | Holds | May start connections to |
|---|---|---|
| Public (DMZ) | Reverse proxy, anything the internet reaches | Application ports, DNS, time |
| Application | Your services | Data ports, named outside APIs through a proxy |
| Data | Databases, storage | Backup target, DNS, time |
| Management | BMCs, hypervisors, switches, bastion | Everything, from very few people |
| Guests and lab | Anything you do not maintain | The internet only |

Internet traffic starts connections only into the public zone. Zones are usually [VLANs](/learn/networks/addresses-you-wont-regret) with a router between them that filters.

## A host that routes between them

```text title="/etc/nftables.conf"
#!/usr/sbin/nft -f
flush ruleset

table inet filter {
  chain input {
    type filter hook input priority filter; policy drop;
    ct state established,related accept
    ct state invalid drop
    iif lo accept
    meta l4proto { icmp, ipv6-icmp } accept
    iifname "mgmt0" tcp dport 22 accept
  }
  chain forward {
    type filter hook forward priority filter; policy drop;
    ct state established,related accept
    iifname "wan0" oifname "dmz0" tcp dport { 80, 443 } accept
    iifname "dmz0" oifname "app0" tcp dport 8080 accept
    iifname "app0" oifname "data0" tcp dport 5432 accept
    iifname { "dmz0", "app0", "data0" } oifname "wan0" udp dport 123 accept
    limit rate 10/minute log prefix "fwd-drop: "
  }
}
```

`established,related` lets replies through, so each rule describes only who may start. The `inet` family covers IPv4 and IPv6 together, which closes the classic hole of a tight IPv4 firewall and an open IPv6 one.

`flush ruleset` with the whole file makes the load all or nothing. It also wipes rules that Docker or other tools added, so do not use it on a container host. Check before loading with `nft -c -f`, and arm a way back when you work remotely:

```bash
nft -c -f /etc/nftables.conf &&
  { systemd-run --on-active=5min nft flush ruleset; nft -f /etc/nftables.conf; }
```

If you are locked out, the ruleset clears itself in five minutes. Cancel the timer once you have opened a new session successfully.

## Keep the ICMP that networks need

Dropping all ICMP breaks path MTU discovery, and IPv6 cannot work at all without parts of ICMPv6. Accept it, and rate limit if you must. See [debug the network](/learn/networks/debug-the-network).

## Two places people get surprised

Docker publishes ports with its own rules, ahead of ufw's. Bind to `127.0.0.1` unless the port is meant to be public, and filter published ports in the `DOCKER-USER` chain.

Kubernetes pods accept and send anything until a NetworkPolicy selects them, and policies need a network plugin that enforces them. Start per namespace with deny all, then allow DNS, then each flow.

```size
small: One host. Default deny inbound, SSH from your VPN only, containers bound to localhost. Scan yourself from outside once.
medium: Public, app, data and management zones. Outbound allowed by list. Rules in Git, checked in CI.
large: Filtering at the zone edges and on each host, outbound through proxies that log by name, and alerts on new drops from inside.
```

## Where it still bites

Address rules age. SaaS APIs move, so outbound allow lists by address rot. Filter by name at an HTTP proxy for those.

A stateful firewall has a table that can fill, and it breaks when the two directions of a flow take different paths.

A firewall does nothing against a flood that fills your line. That needs help upstream: your provider's filtering, or a network in front of you.

## When to ignore some of this

On a throwaway lab, outbound filtering mostly wastes evenings. On anything holding customer data, it is what turns a break-in into a contained one.
