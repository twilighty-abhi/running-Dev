---
title: A load balancer you run needs a partner and an honest health check
summary: Build an HAProxy pair with a shared address, know how long a failure takes to clear, and decide when direct return is worth it.
level: design
minutes: 11
verified: 2026-12-31
applies: HAProxy 3.2 and 3.4 LTS, keepalived 2.x
terms: [HAProxy, keepalived, VRRP, virtual IP, health check, direct server return, DSR, draining]
models: [blast-radius, make-it-visible]
check:
  - q: HAProxy checks every 2 seconds and marks a server down after 3 failures. Roughly how long does a dead server keep receiving requests?
    options: ["Under a second", "About 6 seconds", "About 60 seconds", "Until a person removes it"]
    answer: 1
    why: Three consecutive failed checks at 2 second intervals. Timeouts on a hung server can stretch it.
  - q: The active balancer's HAProxy process dies but the machine stays up. With no tracking script, what does keepalived do?
    options: ["Moves the address to the peer at once", "Keeps the address where nothing serves it", "Restarts HAProxy and carries on", "Withdraws the route from the network"]
    answer: 1
    why: VRRP watches whether the peer is alive, not whether your service works. You have to tell it what to check.
  - q: When does direct server return pay off?
    options: ["When requests are large and replies small", "When replies are far larger than requests", "When the balancer must rewrite HTTP headers", "When servers are in different regions"]
    answer: 1
    why: Only requests pass through the balancer, so large replies no longer cross it. It cannot read or change anything in them.
sources:
  - title: "HAProxy 3.2 configuration manual"
    url: https://docs.haproxy.org/3.2/configuration.html
    note: Health check defaults of 2000 ms interval and fall 3, redispatch
  - title: "HAProxy: Releases"
    url: https://www.haproxy.org/
    note: Long term support branches
  - title: "keepalived.conf manual"
    url: https://raw.githubusercontent.com/acassen/keepalived/master/doc/man/man5/keepalived.conf.5.in
    note: track_script, weight, unicast_peer and nopreempt
  - title: "RFC 9568: VRRP version 3"
    url: https://www.rfc-editor.org/rfc/rfc9568
    note: Advertisement interval and the takeover timer
  - title: "Linux Virtual Server: Direct routing"
    url: http://www.linuxvirtualserver.org/VS-DRouting.html
    note: How direct return works on one LAN, and the ARP problem
  - title: "Meta: Open-sourcing Katran"
    url: https://engineering.fb.com/2018/05/22/open-source/open-sourcing-katran-a-scalable-network-load-balancer/
    note: Direct server return at large scale
---
One load balancer in front of three servers moves the single point of failure one box to the left. Two balancers with one address between them fix that, if the address moves for the right reasons.

If a cloud or your provider offers a balancer, take it. This lesson is for when nobody does.

```predict
q: Two balancers share an address with VRRP. A switch fault stops them hearing each other while both can still reach users. What happens?
options: ["The backup waits for a person", "Both may claim the address", "Both release the address", "Traffic is shared evenly"]
answer: 1
why: A backup that hears nothing assumes the other is dead. Both answer for one address, and clients reach whichever last announced itself.
```

## HAProxy

```text title="/etc/haproxy/haproxy.cfg"
global
    log /dev/log local0
defaults
    mode http
    log global
    option httplog
    option redispatch
    retries 2
    timeout connect 3s
    timeout client 30s
    timeout server 30s
frontend web
    bind :80
    default_backend app
backend app
    balance leastconn
    option httpchk GET /readyz
    http-check expect status 200
    default-server check inter 2s fall 3 rise 2
    server app1 10.20.20.11:8080
    server app2 10.20.20.12:8080
    server app3 10.20.20.13:8080
```

Terminate TLS on the `bind` line in real use. The check asks the application, not only the port. Keep it shallow: a check that also tests the database can [eject the whole fleet](/learn/designing-for-failure/health-checks-that-kill).

Before a release, drain a server rather than cutting it, over the admin socket: `set server app/app1 state drain`.

## The shared address

```text title="/etc/keepalived/keepalived.conf (first balancer)"
global_defs {
    enable_script_security
    script_user nobody
}
vrrp_script haproxy_ok {
    script "/usr/bin/curl -fsS -o /dev/null http://127.0.0.1:8405/"
    interval 2
    fall 3
    rise 2
}
vrrp_instance web {
    interface eth0
    state BACKUP
    virtual_router_id 51
    priority 150
    advert_int 1
    nopreempt
    unicast_src_ip 10.20.20.2
    unicast_peer { 10.20.20.3 }
    virtual_ipaddress { 10.20.20.100/24 }
    track_script { haproxy_ok }
}
```

For the script, add to HAProxy a frontend with `bind 127.0.0.1:8405` and `monitor-uri /`. The second machine is the same with priority 100 and the addresses swapped.

With no `weight`, a failing script puts the instance in fault state and it releases the address. `nopreempt` stops a repaired node taking the address back and causing a second interruption.

Add up a takeover. A dead machine is noticed after three advertisements plus a small priority-based delay, so a little over 3 seconds here. A dead HAProxy takes the script's three failures, about 6 seconds. Then the neighbours must learn the new hardware address, which the new holder announces.

VRRP needs both nodes on one layer 2 network. Across routed networks, announce the address with [BGP](/learn/networks/bgp-for-operators) instead.

## Direct server return

Normally replies go back through the balancer. In **DSR** the balancer forwards only the request, and the server answers the client directly, using the shared address as its source. A balancer then carries a small fraction of the bytes, which suits downloads and video.

The costs: each server must hold the address without answering ARP for it, the balancer sees no replies and cannot do TLS or HTTP rules, and the simple form needs one LAN. Very large operators use encapsulating versions such as Meta's Katran.

```size
small: One Caddy or HAProxy on the app server. A second balancer with one server behind it protects nothing.
medium: A pair with keepalived, TLS on the balancer, drain in the deploy script.
large: A layer 4 tier spread by routing (equal cost paths) with consistent hashing, in front of layer 7 proxies you scale like any service.
```

## Where it still bites

A takeover drops connections that were open on the dead node. Clients must retry, and [retries need limits](/learn/designing-for-failure/retries-without-self-harm).

Behind a TCP balancer the server sees the balancer's address. Use the PROXY protocol or forwarded headers, and trust them only from your own balancers.

Test by pulling the power, not by stopping the service. A polite shutdown announces itself and a dead machine does not.

## When to ignore this

With one application server, or a managed balancer available, building a pair is practice, not reliability.
