---
title: A small rented server teaches more than your next box
summary: Join your home lab to a cheap VPS with WireGuard, publish one app from behind CGNAT, and gain a second site to fail over to.
level: design
minutes: 11
verified: 2026-12-31
terms: [tier 7, VPS, WireGuard, CGNAT, Tailscale, Cloudflare Tunnel, reverse proxy, hybrid]
models: [blast-radius, undo-first]
check:
  - q: Your router's WAN address is 100.72.4.9. You forward port 443 and nobody outside can reach you. Why?
    options: ["The certificate is missing", "Your router has no public address", "Port 443 is reserved for Indian ISPs", "DNS has not updated"]
    answer: 1
    why: 100.64.0.0/10 is reserved for carrier-grade NAT. The forward on your router never sees traffic, because it is stopped at the provider's NAT.
  - q: Why does the home end set PersistentKeepalive in WireGuard?
    options: ["To encrypt faster", "To keep the NAT path open", "To rotate keys", "To compress traffic"]
    answer: 1
    why: WireGuard is silent when idle. Without a packet now and then, the NAT forgets the mapping and incoming traffic has nowhere to go.
  - q: Why not stretch one etcd cluster across home and the rented server?
    options: ["etcd cannot use WireGuard", "A bad link would cost quorum", "It needs a licence", "VPS disks cannot store etcd"]
    answer: 1
    why: etcd needs frequent, quick agreement. Run two small clusters from one repository, and replicate data between them.
sources:
  - title: "WireGuard: Quick start"
    url: https://www.wireguard.com/quickstart/
    note: Keys, wg-quick and persistent keepalive
  - title: "RFC 6598: Shared address space"
    url: https://www.rfc-editor.org/rfc/rfc6598
    note: The 100.64.0.0/10 range used for carrier-grade NAT
  - title: "Tailscale: Pricing"
    url: https://tailscale.com/pricing
    note: The free Personal plan
  - title: "Tailscale: Subnet routers"
    url: https://tailscale.com/kb/1019/subnets
    note: IP forwarding and advertising routes
  - title: "Cloudflare Tunnel: Get started"
    url: https://developers.cloudflare.com/tunnel/setup/
    note: Publishing an application and installing cloudflared as a service
  - title: "Cloudflare: Request body limits by plan"
    url: https://developers.cloudflare.com/workers/platform/limits/
    note: 100 MB on Free and Pro
  - title: "Oracle Cloud: Always Free resources"
    url: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
    note: A free option for the rented end
  - title: "SANS Internet Storm Center: Scans for Proxmox servers"
    url: https://isc.sans.edu/diary/33324
    note: Why management pages must not be published
---
A home lab has one address, often not even a public one, one power line and one building. A small server somewhere else gives you a front door, a far site and something that stays up when your house does not. It costs less than a new machine.

```predict
q: Your home connection is behind carrier-grade NAT. Can a server on the internet still send requests to an app at home?
options: ["No, not without a static IP", "Yes, if home dials out first", "Only over IPv6", "Only with a port forward"]
answer: 1
why: NAT blocks connections that start outside. A tunnel that starts at home creates the path, and replies and requests then travel inside it.
```

First check what you have. If the WAN address on your router differs from what a "what is my IP" page shows, or starts in `100.64.0.0/10`, you are behind [CGNAT](/learn/networks/nat-and-cgnat).

## Pick a way in

| Way | Good for | The price |
|---|---|---|
| Tailscale | Your own access to the lab | A company runs the coordination; free for up to 6 users |
| WireGuard to a VPS | Publishing apps, any protocol, full control | You patch the VPS |
| Cloudflare Tunnel | A few web apps, no server to run | Cloudflare decrypts the traffic; request bodies capped at 100 MB on Free and Pro |

Use a private VPN for everything administrative, whichever you choose for the public.

## WireGuard by hand, once

Rent the smallest VPS near you, or use an [Oracle Always Free](/learn/home-lab/free-cloud) machine. Disable password logins and allow only SSH, UDP 51820 and ports 80 and 443. On both ends:

```bash
sudo apt install wireguard
wg genkey | (umask 077; sudo tee /etc/wireguard/key) |
  wg pubkey | sudo tee /etc/wireguard/pub
```

`/etc/wireguard/wg0.conf` on the VPS:

```ini
[Interface]
Address = 10.99.0.1/24
ListenPort = 51820
PrivateKey = <vps private key>

[Peer]
PublicKey = <home public key>
AllowedIPs = 10.99.0.2/32
```

On the home machine:

```ini
[Interface]
Address = 10.99.0.2/24
PrivateKey = <home private key>

[Peer]
PublicKey = <vps public key>
Endpoint = vps.example.com:51820
AllowedIPs = 10.99.0.1/32
PersistentKeepalive = 25
```

Then `sudo systemctl enable --now wg-quick@wg0` on both, and `sudo wg show` should report a recent handshake.

On the VPS, run Caddy, Traefik or HAProxy and forward only the named apps to `10.99.0.2`. Forwarding raw TCP on 443 keeps your TLS keys at home.

`AllowedIPs` above exposes one address, not your house. Widen it only on purpose, because a broken-into VPS can reach whatever you listed.

## The tunnel services

```bash
# Tailscale, on a machine at home that should route your lab subnet
echo 'net.ipv4.ip_forward = 1' | sudo tee -a /etc/sysctl.d/99-tailscale.conf
sudo sysctl -p /etc/sysctl.d/99-tailscale.conf
sudo tailscale up
sudo tailscale set --advertise-routes=192.168.10.0/24

# Cloudflare Tunnel, with the token the dashboard gives you
sudo cloudflared service install "$TUNNEL_TOKEN"
```

Approve the route in the Tailscale admin console.

## What it lets you practise

Run a second K3s on the VPS from the [same Git repository](/learn/safe-delivery/gitops), send database backups or a replica there, then switch off the house and move DNS. Measure how long you were gone and what you lost, and then fail back, which is the harder half. See [deciding to fail over](/learn/recovery/deciding-to-fail-over) and the [recovery lab](/labs/recovery-strategy).

## Money and power

The home end adds no power. The rented end is free on an Always Free machine, and otherwise a small monthly fee that changed at several providers during 2026, so check the current page. Suppose US$6 a month: US$72 a year, less than half of one used mini PC.

```size
small: "Free: Tailscale for access, nothing public."
medium: "A few hundred rupees or US$6 a month: a VPS, WireGuard and one published app."
large: "A second K3s on the VPS, replicated data and a failover drill every quarter."
```

Small, medium and large here mean your budget or need.

## Where it still bites

Tunnels lower the usable packet size, so large responses may hang while small ones work: check [MTU](/learn/networks/debug-the-network). The VPS is now your single public entry. And never publish Proxmox, a Kubernetes API, a database, a model server or any dashboard with a default login. In September 2026 SANS reported scans for Proxmox servers after an advisory about old releases.

## When to ignore this

If nobody outside needs your apps and you are not practising two sites, a VPN alone is enough. If your provider gives you a public address and IPv6, you may not need a relay, but you then run the front door at home.
