---
title: A port forward cannot work when your router has no public address
summary: Tell which kind of NAT you are behind in two minutes, and choose a way in that will keep working.
level: diagnose
minutes: 9
verified: 2026-12-31
terms: [NAT, CGNAT, port forwarding, hairpin NAT, IPv6, NAT traversal, masquerade]
models: [follow-one-request, what-changed]
check:
  - q: Your router shows a WAN address of 100.91.3.7. A "what is my IP" page shows 49.37.10.2. What does this tell you?
    options: ["DNS is out of date", "Your provider translates your traffic again after your router does", "Your router's firewall is blocking the page", "You have two public addresses"]
    answer: 1
    why: 100.64.0.0/10 is reserved for carrier-grade NAT. A second translation sits above your router, and nothing you set on the router reaches past it.
  - q: A port forward works from mobile data but fails from a laptop on the same LAN as the server. What is missing?
    options: ["A public certificate", "Hairpin NAT, or a local DNS answer for the name", "A second port forward for replies", "IPv6 on the laptop"]
    answer: 1
    why: The inside client talks to the public address. The router must turn that back inside and also rewrite the source, or the reply goes straight to the laptop from the wrong address.
  - q: You move to IPv6 and your server has a global address. Why is it still unreachable from outside?
    options: ["IPv6 needs NAT to be configured", "The router's IPv6 firewall drops unsolicited inbound connections", "Global addresses only work between two IPv6 routers", "DNS cannot store IPv6 addresses"]
    answer: 1
    why: Without NAT the firewall is the only boundary, and home routers commonly block inbound by default. You open the port in the firewall instead of forwarding it.
sources:
  - title: "RFC 6598: Shared Address Space"
    url: https://www.rfc-editor.org/rfc/rfc6598
    note: The carrier-grade NAT range and where providers use it
  - title: "RFC 4787: NAT behavioral requirements for UDP"
    url: https://www.rfc-editor.org/rfc/rfc4787
    note: Mapping behaviour and hairpinning
  - title: "Tailscale: How NAT traversal works"
    url: https://tailscale.com/blog/how-nat-traversal-works
    note: Easy and hard NAT, STUN, and why relays are needed
  - title: "RFC 6092: Simple security in IPv6 residential gateways"
    url: https://datatracker.ietf.org/doc/html/rfc6092
    note: Recommended filtering of inbound flows on home gateways
---
You forwarded port 443, checked it three times, restarted the router, and the outside world still gets a timeout. The setting is fine. The packet never arrives at your router, because your provider translates your traffic a second time and only the provider's box has a public address.

That second layer is **CGNAT**, carrier-grade NAT. It shares one public IPv4 address among many customers.

```predict
q: Behind CGNAT, which of these can still work?
options: ["A port forward on your router", "A dynamic DNS name pointing at your router's WAN address", "A connection that your server opens outwards, then carries requests back"]
answer: 2
why: Translation allows replies to connections that started inside. Forwards and dynamic DNS both need somebody outside to start the connection, which is what CGNAT stops.
```

## Find out in two minutes

Read the WAN address from your router's status page. Then ask the outside:

```bash
curl -4 https://icanhazip.com
```

| Router's WAN address | You have |
|---|---|
| The same as the outside answer | A public address. Forwarding can work |
| `100.64.0.0/10` | CGNAT |
| `10/8`, `172.16/12`, `192.168/16` | Another NAT above you: the provider, or a second router of yours |

A second router of your own is the common false alarm: an ISP modem that routes, with your router behind it. Put the modem in bridge mode, or forward on both.

## What NAT is doing

**Source NAT** (masquerade on Linux) rewrites the source of outgoing packets and remembers the pair, so replies find their way back. **Port forwarding** is destination NAT: a rule that sends new inbound connections to an inside host.

The same memory is why idle connections die. Entries expire, and a tunnel or a long-lived connection through NAT needs a packet now and then.

## Hairpin: works outside, fails inside

A laptop at home opens `app.example.com`, which resolves to your public address. The router must send it back inside and also rewrite the source, or the server answers the laptop directly and the laptop rejects a reply from an address it never called.

Fix it with hairpin (loopback) NAT on the router, or give inside clients the inside address with [split DNS](/learn/networks/dns-you-run). Split DNS is usually cleaner.

## Your ways in

| Way | Works behind CGNAT | The price |
|---|---|---|
| Ask for a public or static IPv4 | It removes CGNAT | A monthly fee, if offered at all |
| IPv6 | Yes | Only reaches clients that have IPv6 |
| Outbound tunnel to a relay you rent | Yes | A server to patch |
| Tunnel service or mesh VPN | Yes | A company in your path or your control plane |

The tunnel recipes are in [join a cheap server](/learn/home-lab/join-a-cheap-server), and the trade-offs in [VPNs and tunnels](/learn/networks/vpns-and-tunnels).

Mesh VPNs can often connect two NATted machines directly: both ask a server what address and port the world sees, then both send at once. That works when a NAT keeps one outside port for all destinations. A NAT that picks a new port per destination defeats it, and the traffic goes through a relay, which is slower.

## IPv6, the way out with a condition

With IPv6 your server gets a global address and nothing is translated. Check what you have:

```bash
ip -6 addr show scope global
curl -6 https://icanhazip.com
```

An address starting `2` or `3` is global. One starting `fd` is private to you. Then open the port in the router's IPv6 firewall, because nothing else is shielding the host. Some providers change your prefix now and then, so the name needs dynamic DNS too.

Publish both `A` and `AAAA` only when both work. A broken IPv6 path hides behind clients that fall back to IPv4, so monitor each family separately.

```size
small: A mesh VPN for yourself. Nothing public, nothing forwarded.
medium: A rented relay with a tunnel for the few public apps, IPv6 alongside, and a check from outside on both.
large: Business lines with static addresses, IPv6 on everything public, and your own address space if you have two providers.
```

## Where it still bites

CGNAT also shares your address's reputation. A neighbour's abuse can get you a CAPTCHA or a block. Services that limit by source address count all of you as one.

Clouds have the same trap under another name. A NAT gateway has a limit of simultaneous connections per destination, and a service that opens a new connection per request can exhaust it. Reuse connections before you add addresses.

## When to ignore this

If everything you publish runs on a cloud or rented server with its own public address, inbound NAT is not your problem.
