---
title: Install the lab in the order that lets you rebuild it
summary: Add GitOps, secrets, certificates, monitoring and backups in an order with no circular dependency and no plain secret in Git.
level: operate
minutes: 11
verified: 2026-12-31
applies: Flux 2.10, K3s 1.37
terms: [GitOps, Flux, SOPS, age, cert-manager, DNS-01, monitoring, bootstrap order]
models: [smallest-version, static-stability, undo-first]
check:
  - q: Your only Git server runs inside the cluster that Flux builds from it. The cluster is lost. What is the problem?
    options: ["Flux is slow to install", "The rebuild needs what was lost", "Git cannot run on Kubernetes", "The certificates expire"]
    answer: 1
    why: This is a circular dependency. Keep the repository somewhere that survives the cluster, or at least mirrored there.
  - q: You want a trusted certificate for grafana.lab.example.com, which is not reachable from the internet. Which ACME challenge works?
    options: ["HTTP-01, on port 80", "DNS-01", "A self signed certificate from ACME", "None, private names cannot have certificates"]
    answer: 1
    why: DNS-01 proves control of the domain with a TXT record, so nothing needs to reach your network. HTTP-01 needs port 80 from outside.
  - q: Where does the age private key that decrypts your secrets belong?
    options: ["In the Git repository beside the secrets", "Only inside the cluster", "Offline copies outside the lab, and a copy in the cluster", "In a ConfigMap"]
    answer: 2
    why: The cluster needs it to decrypt, and you need it to rebuild the cluster. A key that exists only in the lost cluster takes every secret with it.
sources:
  - title: "Flux: Bootstrap for GitHub"
    url: https://fluxcd.io/flux/installation/bootstrap/github/
    note: The bootstrap command and the token it needs
  - title: "Flux: Manage secrets with SOPS"
    url: https://fluxcd.io/flux/guides/mozilla-sops/
    note: age keys, the sops-age secret and encrypting only the data fields
  - title: "cert-manager: Cloudflare DNS-01"
    url: https://cert-manager.io/docs/configuration/acme/dns01/cloudflare/
    note: The scoped API token and solver configuration
  - title: "Let's Encrypt: Staging environment"
    url: https://letsencrypt.org/docs/staging-environment/
    note: Test against staging to stay clear of rate limits
  - title: "Let's Encrypt: Challenge types"
    url: https://letsencrypt.org/docs/challenge-types/
    note: What HTTP-01 and DNS-01 need
  - title: "RFC 8375: home.arpa"
    url: https://www.rfc-editor.org/rfc/rfc8375
    note: A name reserved for home networks
  - title: "Kubernetes blog: Ingress NGINX retirement"
    url: https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/
    note: Why a new lab should not start on it
---
Most labs grow by whatever looked interesting that evening. Six months later nobody, the owner included, can rebuild it. The order matters more than the list: each layer should need only the layers before it.

```predict
q: Which should you set up before installing your first application?
options: ["A dashboard for the dashboards", "A Git repository the cluster follows, with encrypted secrets", "A service mesh", "A container registry inside the cluster"]
answer: 1
why: Everything installed by hand before GitOps has to be found and recreated later. Starting with the repository makes every later step a commit.
```

## The order

| Step | Add | Why now | Weight |
|---|---|---|---|
| 1 | Names and addresses, written down | Everything refers to them | None |
| 2 | A Git repository outside the cluster | The record of the lab | None |
| 3 | SOPS with age | No plain secret ever enters history | None |
| 4 | Flux or Argo CD | From here on, changes are commits | Light |
| 5 | Ingress or Gateway, then cert-manager | Real HTTPS early | Light |
| 6 | One app and its database | Something worth watching | Medium |
| 7 | Metrics, logs, alerts | Now there is something to say | Heavy |
| 8 | Backups and a restore | The app has data | Medium |

Identity, a registry, a mesh and the rest come later, each when you have a question it answers.

## Secrets before GitOps

```bash
age-keygen -o age.agekey        # keep two offline copies
sops --age=<public key> --encrypt \
  --encrypted-regex '^(data|stringData)$' --in-place secret.yaml
```

## The cluster follows Git

```bash
# GITHUB_TOKEN holds a token for this repository, GITHUB_USER your account name
flux bootstrap github --owner="$GITHUB_USER" --repository=homelab \
  --path=clusters/home --personal

cat age.agekey | kubectl create secret generic sops-age \
  --namespace=flux-system --from-file=age.agekey=/dev/stdin
```

Then tell the Flux Kustomization to decrypt with `provider: sops` and that secret. A layout that stays readable:

```
homelab/
  clusters/home/        what this cluster runs
  infrastructure/       network, storage, ingress, certificates
  apps/                 your applications
  docs/                 address plan and restore steps
```

Make `infrastructure` a dependency of `apps` with `dependsOn`, so that a rebuild installs them in order. [GitOps](/learn/safe-delivery/gitops) explains drift and break-glass.

## Names and certificates

Use a subdomain of a domain you own, such as `lab.example.com`, or `home.arpa`, which is reserved for home networks. Public certificate authorities will not issue for `home.arpa`, so a real domain is easier.

Use DNS-01, which opens no port. With Cloudflare, give cert-manager a token limited to Zone DNS Edit and Zone Read, encrypted with SOPS. Point the issuer at Let's Encrypt's staging server until it works, because failed experiments against production can hit rate limits. Public certificates are logged publicly, so a wildcard avoids advertising each service name.

Do not start a new lab on ingress-nginx: it was retired in March 2026. K3s ships Traefik, and [Gateway API](/learn/kubernetes/gateway-api) is where routing is going.

## Monitoring that fits

A full metrics and logs stack can take gigabytes. Start with Prometheus, Alertmanager and a short retention, and add one alert you would act on, such as a disk filling. Also watch the lab from outside itself: a monitor on the cluster cannot report that the cluster is gone.

## DNS, the trap

A home DNS server is a fine project until it runs inside the cluster you are about to upgrade, and the house loses the internet. Run it outside the cluster, or give the router a public fallback and accept that lab names stop resolving.

```size
small: "One node, 8 to 16 GB: steps 1 to 6, and a tiny monitor. Flux, because it is light."
medium: "Three nodes: all eight steps, replicated storage, a database operator."
large: "A serious lab: add a registry, single sign on, Renovate to propose upgrades, and a second cluster to promote changes to."
```

Small, medium and large here mean your budget or need.

## Where it still bites

Upgrades. Every item here releases often, and a lab left for six months is a long evening of breaking changes. Pin versions, let a bot propose updates, and delete what you no longer study. A public repository also shows your network layout to strangers, so check its history before you publish it.

## When to ignore this

If you are trying a tool for one evening, install it by hand in a throwaway cluster. And if your household needs a photo server, not a course, Docker Compose on one box with good backups is less work than any of this.
