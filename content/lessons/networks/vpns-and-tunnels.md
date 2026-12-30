---
title: A VPN is chosen by who runs the key list
summary: Pick between plain WireGuard, a mesh with a hosted control plane and a tunnel service, knowing what each party can see and do.
level: design
minutes: 10
verified: 2026-12-31
terms: [WireGuard, Tailscale, Headscale, IPsec, mesh VPN, control plane, AllowedIPs, tunnel]
models: [blast-radius, count-the-pagers]
check:
  - q: In a hosted mesh VPN, what could someone who takes over your admin account do?
    options: ["Read all of your past traffic", "Add their machine and loosen the rules", "Break the WireGuard cipher itself", "Nothing, since keys stay on devices"]
    answer: 1
    why: Private keys stay on devices, but the control plane decides which public keys every device trusts. Protect that account as you would root.
  - q: Why does a WireGuard peer behind NAT set a persistent keepalive?
    options: ["To rotate its keys on a schedule", "To stop the NAT forgetting the path", "To notice when a key has been stolen", "To raise the usable MTU of the link"]
    answer: 1
    why: WireGuard sends nothing when idle, so the NAT forgets it and incoming packets are dropped.
  - q: A branch office needs to reach one internal web app. What is the least you should expose?
    options: ["The whole 10.0.0.0/8 through the tunnel", "The one address and port it needs, enforced by a firewall at your end", "The app, published to the internet", "Every subnet, with a note asking them to be careful"]
    answer: 1
    why: AllowedIPs chooses addresses, not ports. Pair a narrow route with a firewall rule, so a compromised branch reaches one service.
sources:
  - title: "WireGuard"
    url: https://www.wireguard.com/
    note: Cryptokey routing, roaming, and key distribution left out of scope
  - title: "WireGuard: Known limitations"
    url: https://www.wireguard.com/known-limitations/
    note: UDP only, no obfuscation
  - title: "wg-quick source"
    url: https://git.zx2c4.com/wireguard-tools/plain/src/wg-quick/linux.bash
    note: The automatic interface MTU is the path MTU minus 80
  - title: "Tailscale: Peer relays"
    url: https://tailscale.com/docs/features/peer-relay
    note: Relaying when no direct path exists
  - title: "Tailscale: Pricing"
    url: https://tailscale.com/pricing
    note: Personal plan for up to 6 users
  - title: "Cloudflare Tunnel"
    url: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/
    note: Outbound-only connections from a daemon
  - title: "strongSwan: Forwarding and split tunnelling"
    url: https://docs.strongswan.org/docs/latest/howtos/forwarding.html
    note: MSS and MTU problems with IPsec
---
Encryption is the settled part. The products differ in who holds the list of which machines may talk, and in who sits in the middle of the traffic. Decide those two things and the product follows.

```predict
q: A small team runs plain WireGuard with 12 laptops and 4 servers. A new hire joins. What has to change?
options: ["Only the new laptop's configuration", "The new laptop and every peer it must reach", "Nothing, the server discovers it"]
answer: 1
why: WireGuard has no discovery or accounts. Each side needs the other's public key and allowed addresses. With a hub this is one edit, with a full mesh it is many.
```

## The choices

| Option | Who holds the list | Who can read the traffic | Fits |
|---|---|---|---|
| Plain WireGuard | Your config files | Only the ends | Fixed sites, a few peers |
| Tailscale, NetBird | Their control plane | Only the ends, relays pass ciphertext | People and laptops |
| Headscale with Tailscale clients | Your server | Only the ends | Teams that must own the control plane |
| IPsec | Your devices | Only the ends | Joining cloud gateways and vendor hardware |
| Cloudflare Tunnel | Their account | Cloudflare terminates TLS | Publishing web apps without inbound ports |

Tailscale's Personal plan is free for up to 6 users. When two devices cannot reach each other directly, traffic goes through a relay, theirs or one of your own machines set up as a peer relay.

## Site to site

Point to point basics are in [join a cheap server](/learn/home-lab/join-a-cheap-server). Joining two networks adds routing: each side names the other's subnet and forwards packets.

```ini
# Mumbai gateway, /etc/wireguard/wg0.conf
[Interface]
Address = 10.255.0.1/30
ListenPort = 51820
PrivateKey = <mumbai private key>
PostUp = sysctl -w net.ipv4.ip_forward=1

[Peer]
PublicKey = <pune public key>
Endpoint = pune.example.com:51820
AllowedIPs = 10.255.0.2/32, 10.30.20.0/24
PersistentKeepalive = 25
```

Pune mirrors it with `10.20.20.0/24`. Machines on each LAN need a route to the far subnet via their gateway, usually set once on the site router.

`AllowedIPs` does two jobs: it routes those addresses into the tunnel, and it rejects packets from the peer that claim any other source. It does not filter ports. Put [firewall rules](/learn/networks/firewalls-and-zones) on the tunnel interface.

This also needs [non-overlapping ranges](/learn/networks/addresses-you-wont-regret). Nothing rescues you from two `10.0.0.0/24` sites.

## The overhead

The tunnel wraps each packet, so less fits inside. `wg-quick` sets the interface MTU to the path MTU minus 80, which is 1420 on an ordinary 1500 byte line. If a lower MTU sits somewhere on the path, such as PPPoE or another tunnel, set it by hand and clamp TCP's segment size on the gateway:

```text
tcp flags syn tcp option maxseg size set rt mtu
```

WireGuard runs over UDP only. Networks that block UDP block it, and a mesh product's relay is then what saves you.

## Running it

Keys do not expire in plain WireGuard. Keep a list with owners, remove peers when people leave, and alert when a site's latest handshake (`wg show`) is older than a few minutes while keepalives are on.

```size
small: A hosted mesh, with strong login on its account. Nothing to operate.
medium: A mesh with access rules per group for people, plain WireGuard or IPsec between fixed sites, all in Git.
large: Identity-based access per application for people, redundant gateways with routing between sites, and private circuits where bandwidth justifies them.
```

## Where it still bites

A flat VPN is a LAN extended to every stolen laptop. Grant access per group and per service.

The control plane is a dependency. Existing connections may carry on while it is down, but new devices and changes wait. Keep one way into your servers that does not use the same vendor.

With a tunnel service you inherit its terms, limits and outages. Read the rules on large files and video before you put a media library behind one.

## When to ignore this

One person, one server with a public address: SSH keys and port forwarding over SSH are a VPN enough.
