---
title: The address range you pick today decides what you can connect in three years
summary: Lay out a plan that never overlaps, leaves room to grow and tells you what a machine is from its address.
level: design
minutes: 9
verified: 2026-12-31
terms: [subnet, CIDR, VLAN, RFC 1918, overlap, address plan, ULA]
models: [one-way-door]
check:
  - q: Your office, your cloud network and a partner you must connect to all use 10.0.0.0/16. What is the honest way out?
    options: ["Add a static route on each side", "Renumber one side, or translate addresses at the join and live with it", "Encrypt the link so the ranges stop clashing", "Raise the MTU on the link"]
    answer: 1
    why: A router cannot tell two 10.0.0.0/16 networks apart. Translation works, but every log, firewall rule and DNS answer then has two versions. Renumbering costs more once and less for ever.
  - q: A subnet in an AWS network is a /28. How many addresses can you give to resources?
    options: ["16", "14", "11", "8"]
    answer: 2
    why: A /28 holds 16 addresses and AWS keeps the first four and the last, which leaves 11.
  - q: Why avoid 172.17.0.0/16 for a network that developers reach over a VPN?
    options: ["It is a public range", "Docker hands it out by default on their laptops", "Routers cannot summarise it", "It is reserved for carrier NAT"]
    answer: 1
    why: Docker takes its bridge networks from 172.17.0.0/16 upwards. A laptop with that bridge sends your traffic into a container network.
sources:
  - title: "RFC 1918: Address Allocation for Private Internets"
    url: https://www.rfc-editor.org/rfc/rfc1918
    note: The three private IPv4 ranges
  - title: "RFC 6598: Shared Address Space"
    url: https://www.rfc-editor.org/rfc/rfc6598
    note: 100.64.0.0/10, set aside for carrier-grade NAT
  - title: "RFC 4193: Unique Local IPv6 Unicast Addresses"
    url: https://www.rfc-editor.org/rfc/rfc4193
    note: fd00 prefixes with a random 40-bit identifier
  - title: "AWS: Subnet CIDR blocks"
    url: https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html
    note: Sizes from /16 to /28, and five reserved addresses in each subnet
  - title: "Docker: Networking overview"
    url: https://docs.docker.com/engine/network/
    note: The built-in default address pools
  - title: "Kubernetes: Cluster networking"
    url: https://kubernetes.io/docs/concepts/cluster-administration/networking/
    note: Nodes, pods and Services need ranges that do not overlap
---
Addresses look free to choose, so people take whatever the installer suggests. Then two networks have to be joined, both are `10.0.0.0/24`, and the cheap change has become a weekend of renumbering with every firewall rule in it.

Write the plan down before the second network exists. It is one page.

```predict
q: Two sites, each with a home-router default of 192.168.1.0/24, are joined by a VPN. A laptop at site A opens a page on 192.168.1.20 at site B. What happens?
options: ["It reaches site B through the VPN", "It looks on its own local network and never enters the VPN", "The VPN translates the address for it"]
answer: 1
why: A directly connected network is the most specific route the laptop has for that address, so it asks its own LAN. Nothing is wrong with the VPN.
```

## What you may use

| Range | Size | Watch for |
|---|---|---|
| `10.0.0.0/8` | 16.7 million | The default of many cloud templates |
| `172.16.0.0/12` | 1 million | Docker takes `172.17.0.0/16` upwards |
| `192.168.0.0/16` | 65,536 | Home routers live in `.0.x` and `.1.x` |
| `100.64.0.0/10` | 4 million | Carrier NAT. Tailscale uses it too |

The first three are the private ranges. Leave the fourth alone: your provider or your mesh VPN may already be using it.

## A plan that reads itself

Give each site or cloud region one `/16`, and each role inside it one block. Encode meaning in the digits, so that a log line tells you where a packet came from.

```text
10.20.0.0/16   site Mumbai            10.30.0.0/16   site Pune
  10.20.10.0/24  management and BMCs    10.30.10.0/24  management
  10.20.20.0/24  servers                10.30.20.0/24  servers
  10.20.30.0/24  storage replication    10.30.30.0/24  storage
  10.20.99.0/24  guests and lab         10.30.99.0/24  guests
10.128.0.0/14  Kubernetes pods, one /16 per cluster
10.132.0.0/16  Kubernetes Services, one /20 per cluster
```

The third number matches the VLAN ID. A **VLAN** splits one switch into separate networks by tagging frames. It separates, but it protects only if something filters between VLANs ([firewalls and zones](/learn/networks/firewalls-and-zones)).

## The arithmetic of room

A `/24` is 256 addresses. In a cloud that reserves five, 251 are yours. A `/28` leaves 11.

Pods eat addresses fastest. If each node takes a `/24` for its pods, a `/16` pod range is 256 nodes and then it stops. Pick the node block and the cluster block together, and keep pod, Service and node ranges apart.

Leave gaps. Using `.10`, `.20` and `.30` costs nothing and lets a new role sit next to its relatives. Sites that summarise into one `/16` need one route each, not twenty.

Before you add a range, test it against what you have:

```bash
python3 -c '
import ipaddress as ip, itertools
nets = ["10.20.0.0/16", "10.30.0.0/16", "10.128.0.0/14", "10.129.0.0/16"]
for a, b in itertools.combinations(map(ip.ip_network, nets), 2):
    if a.overlaps(b): print("overlap:", a, b)
'
```

It prints `overlap: 10.128.0.0/14 10.129.0.0/16`. Run it in CI against the file that holds your plan.

## IPv6 at the same time

For internal IPv6, generate a **unique local** prefix once and keep it. The 40 bits after `fd` must be random, so that two companies that merge are very unlikely to collide.

```bash
openssl rand -hex 5 | sed -E 's|(..)(....)(....)|fd\1:\2:\3::/48|'
```

That `/48` holds 65,536 `/64` networks. Use the same subnet number as your VLAN ID, and you are done planning.

```size
small: One /24 that is not 192.168.0.0 or 192.168.1.0, written in the README. Ten minutes.
medium: A /16 per site or account, roles by third number, pod and Service ranges reserved, the overlap check in CI.
large: An address management tool such as NetBox as the source of truth, ranges allocated by request, and cloud accounts that cannot create a network outside their block.
```

## Where it still bites

Somebody else's network is not in your plan. A customer, a payment provider or an acquisition will use `10.0.0.0/16`. For those joins, prefer exposing one service (a proxy or a private endpoint) over joining whole networks, so their addresses never enter your routing.

Cloud networks are also hard to change after the fact. AWS lets you add a secondary range to a network, but you cannot resize the ones you have.

## When to skip it

A single server with a public address and no private peers needs no plan. The moment you add a VPN, a second site or a cluster, you do.
