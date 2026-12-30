---
title: One lookup in a pod can be eight queries and five seconds
summary: Count the queries your service sends for each name, cut the wasted ones, and recognise the timeout signature of a lost packet.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: glibc 2.39, musl (Alpine 3.22), Kubernetes 1.38
terms: [ndots, search domain, resolv.conf, musl, glibc, NodeLocal DNSCache, CoreDNS, FQDN]
models: [follow-one-request, queues-explode]
check:
  - q: With ndots 5 and three search domains, a pod looks up api.example.com for both IPv4 and IPv6. How many queries go out when nothing is cached?
    options: ["2", "4", "8", "16"]
    answer: 2
    why: The name has two dots, so three search domains are tried first and then the name itself. Four names times A and AAAA is eight.
  - q: Latency has a clear band at almost exactly 5 seconds. What is the strongest suspect?
    options: ["A garbage collection pause that happens to run on a schedule", "A DNS query that got no answer and was retried after the resolver's timeout", "CPU throttling", "A slow disk"]
    answer: 1
    why: Five seconds is the resolver's default timeout. Magic numbers in latency graphs are usually timeouts.
  - q: What does a trailing dot, as in api.example.com., change?
    options: ["It makes the lookup go over TCP instead of UDP", "It marks the name as complete, so search domains are not tried", "It skips the cache", "Nothing"]
    answer: 1
    why: A fully qualified name is asked as it is. Two queries replace eight.
sources:
  - title: "Kubernetes: DNS for Services and Pods"
    url: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
    note: The resolv.conf that pods receive and dnsConfig
  - title: "resolv.conf(5)"
    url: https://man7.org/linux/man-pages/man5/resolv.conf.5.html
    note: ndots, timeout and attempts defaults
  - title: "musl: Functional differences from glibc"
    url: https://wiki.musl-libc.org/functional-differences-from-glibc.html
    note: Parallel nameservers and search behaviour
  - title: "Ubuntu bug 1836816: nf_conntrack races"
    url: https://bugs.launchpad.net/ubuntu/+source/linux/+bug/1836816
    note: The A and AAAA race, the 5 second symptom and the partial kernel fixes
  - title: "Kubernetes: NodeLocal DNSCache"
    url: https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/
    note: A cache on each node that avoids DNAT and connection tracking
---
Before your service sends a byte to an external API, it asks for the address. In a Kubernetes pod with default settings it usually asks several times for names that do not exist.

```predict
q: A pod with the default resolver settings looks up example.com. What is the first name it asks the DNS server for?
options: ["example.com", "example.com with the namespace's cluster suffix added", "The address of one of the DNS root servers"]
answer: 1
why: The name has one dot, fewer than five, so the search domains are tried first.
```

## The file that decides

Kubernetes writes a `/etc/resolv.conf` like this:

```text
nameserver 10.96.0.10
search <namespace>.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
```

A name with fewer than `ndots` dots is tried with each search suffix before it is tried as written. That lets `http://orders` work inside the cluster. It also taxes every external name.

## Watch it happen

A container was given three search suffixes and `ndots:5`, then asked for `example.com` while `tcpdump port 53` listened. Trimmed to the questions and answers:

```text
A? example.com.default.svc.cluster.test.      NXDomain
AAAA? example.com.default.svc.cluster.test.   NXDomain
A? example.com.svc.cluster.test.              NXDomain
AAAA? example.com.svc.cluster.test.           NXDomain
A? example.com.cluster.test.                  NXDomain
AAAA? example.com.cluster.test.               NXDomain
A? example.com.                               answered
AAAA? example.com.                            answered
```

Eight queries, six of them wasted. A node that adds its own search domain adds two more.

## Five seconds

The resolver's default timeout is 5 seconds, with 2 attempts. In an earlier run of the same test, the test machine's DNS server never answered the `.cluster.local` names. The capture shows the query, silence, the same query 5.0 seconds later, and 5 more seconds of waiting before it gave up on the search list and asked for the plain name.

In clusters there is a known cause of the lost packet. The resolver sends the A and AAAA queries at nearly the same moment from one socket. Under NAT, both try to create a connection tracking entry, one can lose the race and is dropped, and the application waits 5 seconds. Kernel fixes arrived in stages, including 4.19 and 5.0, and did not close every case.

## Fixes, cheapest first

1. **Reuse connections.** A pooled client resolves once per connection, not once per request.
2. **Write external names in full**, with the trailing dot, where your TLS and HTTP libraries accept it. Test this, since some do not.
3. **Lower ndots** for pods that mostly call external names:

```yaml
spec:
  dnsConfig:
    options:
      - { name: ndots, value: "2" }
```

With `2`, `orders` and `orders.shop` still go through the search list, and `api.example.com` is asked directly.

4. **Run NodeLocal DNSCache.** Pods then ask a cache on their own node, without DNAT or connection tracking, and the cache can talk to CoreDNS over TCP.

## Alpine is different

Alpine uses musl, not glibc. musl asks all configured nameservers at once and takes the first reply, and for names with at least `ndots` dots it never falls back to the search list. Options such as `single-request` that work around the race in glibc do not apply. In the same test on Alpine 3.22 the query names matched glibc's. Test resolution in the image you ship.

```size
small: Nothing to tune. Reuse HTTP connections.
medium: Look at CoreDNS request rate and the share of NXDOMAIN answers. A large share means search suffixes are being wasted.
large: Run NodeLocal DNSCache, set dnsConfig in the service template for services that call outside, and alert on resolver latency as users see it.
```

## Where it still catches you

Adding CoreDNS replicas does not fix a packet lost on the client's node.

Some runtimes cache answers for longer than the record says, and some not at all. A failover that relies on DNS is only as fast as the slowest cache.

## When to ignore it

Keep `ndots:5` if your traffic is mostly between services by short name. Lowering it breaks names that relied on the search list and had more dots than the new value.
