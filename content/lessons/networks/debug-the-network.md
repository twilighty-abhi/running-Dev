---
title: Prove which side lost the packet before you change anything
summary: Work from name to route to socket to capture, and recognise the MTU black hole that lets small requests through and hangs large ones.
level: diagnose
minutes: 11
verified: 2026-12-31
terms: [tcpdump, mtr, MTU, MSS, path MTU discovery, black hole, packet capture, retransmission]
models: [follow-one-request, what-changed, one-change-at-a-time]
check:
  - q: mtr shows 40% loss at hop 4 and 0% at every later hop, including the destination. What is the right reading?
    options: ["Hop 4 is dropping your traffic", "Hop 4 is stingy with replies only", "The destination host is faulty", "The return path is broken"]
    answer: 1
    why: Routers often rate limit the replies they generate. Loss that does not carry on to later hops is not loss of forwarded traffic.
  - q: ping and SSH login work, but copying a file hangs just after it starts. What do you test first?
    options: ["How fast DNS resolves", "The largest unfragmented packet", "The server's CPU load", "The type of the SSH key"]
    answer: 1
    why: Small packets fit and full-sized ones do not. When the ICMP message that says so is lost, the sender retransmits the same large packet until it gives up.
  - q: A capture on the server shows the client's SYN arriving and a SYN-ACK leaving. The client never sees it. Where is the problem?
    options: ["The application is not listening", "Somewhere on the way back, or at the client", "The client's DNS", "The server's accept queue"]
    answer: 1
    why: The server answered. The loss is after it left, so look at the return path, asymmetric routing and stateful firewalls.
sources:
  - title: "tcpdump manual"
    url: https://man7.org/linux/man-pages/man8/tcpdump.8.html
    note: Capture filters, snapshot length and file rotation
  - title: "RFC 2923: TCP problems with path MTU discovery"
    url: https://www.rfc-editor.org/rfc/rfc2923
    note: The black hole failure
  - title: "Linux kernel: IP sysctl"
    url: https://docs.kernel.org/networking/ip-sysctl.html
    note: tcp_mtu_probing values
  - title: "Cloudflare: Path MTU discovery in practice"
    url: https://blog.cloudflare.com/path-mtu-discovery-in-practice/
    note: How filtered ICMP causes black holes, and the ICMP type to look for
---
Network faults invite guessing: restart the app, raise a timeout, blame the provider. Each guess changes something and proves nothing. A better habit is to cut the path in half, look, and cut again.

Start by writing down who is affected, from where, to where, since when, and whether it is every time. "Always from the office, never from mobile" already names a suspect.

```predict
q: An API works for small responses and hangs for large ones, only over your VPN. What is the likeliest cause?
options: ["The API runs out of memory on big replies", "Big packets do not fit and nobody is told", "The VPN throttles anything that looks large", "TCP cannot carry responses of that size"]
answer: 1
why: A tunnel adds headers, so its path MTU is smaller. If the "too big" message never reaches the sender, only small packets get through.
```

## The order

Each step takes a minute and removes a suspect.

```bash
dig +short api.example.com             # the address you think it is?
ip route get 203.0.113.10              # which interface and gateway?
mtr -rwbzc 100 203.0.113.10            # where along the path?
ss -ti dst 203.0.113.10                # retransmits and round trip time
curl -v --max-time 10 https://api.example.com/healthz
```

In `mtr`, only loss that continues to the last hop matters. Run it from both ends if you can, because the way back is often a different road. If ICMP is filtered, probe with TCP: add `-T -P 443`.

For bad cables and ports, `ip -s link` and `ethtool -S eth0` show error and drop counters. Rising CRC errors mean hardware.

## Capture at two points

This is the step that ends arguments. Capture the same flow on both ends, or on both sides of the suspect box.

```bash
sudo tcpdump -ni any -s 128 -w /tmp/api.pcap \
  -C 100 -W 5 'host 203.0.113.10 and tcp port 443'
```

`-s 128` keeps headers and little else, and the last two options cap the files. Captures can hold personal data and tokens, so treat them like logs with secrets.

| You see | It means |
|---|---|
| SYN leaves, never arrives | Dropped between: firewall, route or NAT |
| SYN arrives, no SYN-ACK | Host firewall, or nothing listening |
| SYN arrives, reset returns | Nothing listening on that address and port |
| Large segment repeats, small ones acknowledged | MTU |
| Long gap, then the server's reply | The application, not the network |

## The black hole at full size

Path MTU discovery sends packets marked "do not fragment". A router that cannot forward one must send back an ICMP message saying so. If a firewall eats that message, or the router never sends it, the sender retransmits for ever. The handshake is small, so the connection looks healthy.

Find the limit. 28 bytes of IP and ICMP headers sit on top of the size you give:

```bash
ping -M do -s 1472 -c 3 203.0.113.10   # 1500 in total
ping -M do -s 1372 -c 3 203.0.113.10   # 1400 in total
```

Fixes, best first: stop dropping ICMP "fragmentation needed" (type 3, code 4) and ICMPv6 "packet too big"; set the tunnel interface's MTU correctly; clamp the TCP segment size on the router. As a host-side safety net, `net.ipv4.tcp_mtu_probing=1` makes Linux probe for a working size once it detects a black hole.

Work the [hang at 1400 bytes](/incidents/the-hang-at-1400-bytes) before you meet it at night. For the path inside a host or cluster, use [follow a packet](/learn/linux/follow-a-packet).

```size
small: curl -v, dig, ss and mtr. Know what each rules out.
medium: A debug image or host with tcpdump ready, probes from outside for the paths users take, one page of expected routes and MTUs.
large: Continuous probing between every pair of sites, interface error and drop alerts, flow records, and captures you can start at the edge without logging into ten boxes.
```

## Where it still bites

Faults that come and go need data from the time they happened. Keep a rolling capture or probe history running where the fault shows.

Network cards merge and split segments, so a host capture can show packets larger than the MTU. Capture on a middle device, or turn offloads off briefly.

Load balancers and several equal paths mean one test flow can be healthy while others fail. Vary the source port.

## When to skip the method

If it began with your own change minutes ago, undo the change first and investigate afterwards.
