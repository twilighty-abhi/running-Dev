---
title: Certificates now expire too fast to renew by hand
summary: Automate issue and renewal with ACME, pick the right challenge, and alert on what clients actually see.
level: operate
minutes: 10
verified: 2026-12-31
applies: CA/Browser Forum Baseline Requirements as of December 2026
terms: [ACME, DNS-01, HTTP-01, ARI, certificate lifetime, internal CA, step-ca, mTLS]
models: [make-it-visible, count-the-pagers]
check:
  - q: A cron job renews a certificate when it is 60 days old. The authority starts issuing 45 day certificates. What happens?
    options: ["Renewals happen early and nothing breaks", "The certificate expires before the job ever renews it", "The authority extends the old lifetime", "The job renews twice as often by itself"]
    answer: 1
    why: A 45 day certificate is dead 15 days before the job acts. Let the authority say when through ARI, or renew at a fraction of the lifetime.
  - q: You need a certificate for a server that is not reachable from the internet. Which proof of control works?
    options: ["HTTP-01", "DNS-01", "TLS-ALPN-01", "None, public certificates need a public server"]
    answer: 1
    why: DNS-01 proves control of the name by publishing a TXT record. The server itself is never contacted.
  - q: The renewal succeeded and the file on disk is new, but users still see the old expiry. What is the likeliest cause?
    options: ["Browsers cache certificates for days", "The server never reloaded the new file", "Certificate transparency logs lag behind", "The authority revoked the new one"]
    answer: 1
    why: Most servers read the certificate at start or reload. Renewal needs a deploy hook, and monitoring must test the live connection.
sources:
  - title: "CA/Browser Forum: Baseline Requirements"
    url: https://cabforum.org/working-groups/server/baseline-requirements/requirements/
    note: Maximum validity of 200 days from 15 March 2026, 100 from 2027, 47 from 2029, and shorter reuse of validation
  - title: "Let's Encrypt: Decreasing certificate lifetimes to 45 days"
    url: https://letsencrypt.org/2025/12/02/from-90-to-45
    note: 64 days in February 2027, 45 days in February 2028, ARI and renewal timing
  - title: "Let's Encrypt: 64-day certificate lifetimes coming February 2027"
    url: https://letsencrypt.org/2026/10/07/64-day-certs
    note: Date, and hard-coded renewal intervals to look for
  - title: "Let's Encrypt: Challenge types"
    url: https://letsencrypt.org/docs/challenge-types/
    note: What HTTP-01 and DNS-01 can do, and the risk of DNS credentials
  - title: "Let's Encrypt: Ending TLS client authentication certificate support"
    url: https://letsencrypt.org/2025/05/14/ending-tls-client-authentication
    note: Public certificates from it can no longer be used as client certificates
  - title: "step-ca documentation"
    url: https://smallstep.com/docs/step-ca/
    note: A private authority that speaks ACME
---
A yearly certificate renewed by hand was a calendar reminder. That world is over. Browsers and authorities have agreed to shorten public certificates in steps, and the first step is already in force.

| Issued from | Longest public certificate | Domain proof may be reused for |
|---|---|---|
| 15 March 2026 | 200 days | 200 days |
| 15 March 2027 | 100 days | 100 days |
| 15 March 2029 | 47 days | 10 days |

Let's Encrypt moves faster. Its default goes from 90 days to 64 on 10 February 2027 and to 45 on 16 February 2028, and the time it remembers your domain proof falls from 30 days to 10 and then to 7 hours.

```predict
q: A renewal job has been broken for a month without anyone noticing, on 45 day certificates renewed at two thirds of life. How much time is left?
options: ["About a month, as planned", "15 days at most, possibly none", "About 60 days, as before"]
answer: 1
why: Renewal at day 30 leaves 15 days of life. A certificate that fell due just after the job broke has been expired for two weeks.
```

## Pick the challenge

**ACME** is the protocol that issues certificates without people. It asks you to prove you control the name.

**HTTP-01** serves a token on port 80. Simple, but the server must be reachable and it cannot issue wildcards. **DNS-01** puts a TXT record at `_acme-challenge.<name>`. It works for private hosts and wildcards, and it needs DNS write access on the machine.

That access is the risk: a token that can edit your zone can point your mail and website elsewhere. Narrow it. Point the challenge name at a small zone that holds nothing else, once:

```text
_acme-challenge.git.int.example.com.  CNAME  git.acme.example.net.
```

The client's credentials then only need to write in `acme.example.net`.

## Renew when told

Do not write "renew at day 60". Use a client that supports **ARI** (ACME Renewal Information), where the authority says when to renew, including early if it must replace certificates. Without ARI, renew at about two thirds of the lifetime, and run the job at least daily.

Then make the server load it, and rehearse:

```bash
certbot renew --deploy-hook "systemctl reload haproxy"
certbot renew --dry-run
```

## Watch from outside

The file on disk is not what users get. Probe the live endpoint, here with the Prometheus blackbox exporter:

```yaml prometheus-rules
groups:
  - name: certificates
    rules:
      - alert: CertificateNearExpiry
        expr: probe_ssl_earliest_cert_expiry - time() < 14 * 86400
        for: 1h
        labels: { severity: ticket }
        annotations: { summary: "{{ $labels.instance }} expires within 14 days" }
      - alert: CertificateProbeMissing
        expr: absent(probe_ssl_earliest_cert_expiry)
        for: 1h
        labels: { severity: ticket }
```

Set the threshold below your renewal point, or every healthy certificate pages you. With 45 day certificates renewed at day 30, a healthy one never drops below about 15 days.

## Inside your network

Public certificates appear in public transparency logs, so their names are not secret. For service to service traffic, run a private authority such as **step-ca**, which speaks ACME and can issue certificates that live for hours.

Mutual TLS, where the client also presents a certificate, belongs on a private authority. Let's Encrypt stopped issuing certificates usable for client authentication in 2026.

The hard part of a private authority is the root: getting it into every trust store, and replacing it one day. Plan both before you issue the first certificate.

```size
small: Caddy, Traefik or your platform's built-in certificates, plus one outside check that emails you.
medium: ACME on every endpoint with DNS-01 delegation where needed, deploy hooks, expiry alerts for every name from an inventory.
large: One supported path for teams, a private authority with short lifetimes, certificate discovery from transparency logs and network scans, and alerts on rate limit failures.
```

## Where it still bites

Things that cannot speak ACME: appliances, old load balancers, partners who pin your certificate. Put a proxy you control in front, and get the pins removed, because a pin to a certificate that changes every six weeks is an outage with a date.

Automation that fails silently is now your main risk. The authority's rate limits can also block a fleet that reissues everything at once after a mistake.

## When to ignore it

Never for public names. For a lab with no users, a private authority with long lifetimes is fine, as long as you know it is not practising what production does. Cluster certificates are their own subject: see [certificates before they bite](/learn/clusters/certificates-before-they-bite).
