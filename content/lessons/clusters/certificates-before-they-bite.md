---
title: Your cluster has a one year fuse
summary: Know which certificates expire, what renews them without you, and how to be told a month ahead.
level: operate
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38, K3s 1.37
terms: [certificate expiry, rotation, certificate authority, PKI, check-expiration]
models: [make-it-visible, what-changed]
check:
  - q: A kubeadm cluster was built 13 months ago and never upgraded. kubectl now fails with an expired certificate. Pods still serve traffic. What happened?
    options: ["The cluster CA expired along with everything it signed", "Control plane leaf certificates, valid one year, were never renewed", "The kubelet client certificates rotated too early", "etcd ran out of space and rejected the credentials"]
    answer: 1
    why: Leaf certificates default to one year and are renewed by kubeadm upgrade. No upgrade, no renewal. The CA lasts ten years.
  - q: A K3s server has run for 14 months without a restart. Why can its certificates be expired although K3s renews them automatically?
    options: ["Automatic renewal needs a support contract", "Renewal happens when K3s starts, if within 120 days of expiry", "Renewal covers agents and never servers", "The SQLite datastore blocks certificate renewal"]
    answer: 1
    why: The check runs at startup. A process that never restarts never reaches it.
  - q: After kubeadm certs renew all, the API server still presents the old certificate. What is missing?
    options: ["A new CA", "Restarting the control plane static pods", "A new join token", "Draining the workers"]
    answer: 1
    why: Not every component reloads certificates while running. Restart the static pods on every control plane node.
sources:
  - title: "Kubernetes: Certificate management with kubeadm"
    url: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
    note: Lifetimes, renewal on upgrade, manual renewal and restarts
  - title: "K3s: certificate"
    url: https://docs.k3s.io/cli/certificate
    note: 365 days, renewal at startup within 120 days, rotate and check
  - title: "Kubernetes: Metrics reference"
    url: https://kubernetes.io/docs/reference/instrumentation/metrics/
    note: The client certificate expiry histogram on the API server
---
Certificate expiry is the most predictable outage there is. The date is printed inside the file. It still happens, because the cluster works perfectly until the second it does not, and the people who built it have often moved on.

```predict
q: You upgrade a kubeadm cluster every eight months. How often must you renew control plane certificates by hand?
options: ["Once a year, on the anniversary of the install", "Never, while upgrades keep happening within a year of each other", "After every upgrade, on each control plane node", "Every 90 days, as for public web certificates"]
answer: 1
why: kubeadm upgrade renews the certificates it manages by default. The clusters that get caught are the ones left alone.
```

## What expires

| Certificate | Default life | Who renews it |
|---|---|---|
| Control plane and etcd leaf certificates (kubeadm) | 1 year | `kubeadm upgrade`, or you |
| `admin.conf` and other kubeconfig files | 1 year | The same |
| Cluster CAs | 10 years | Nobody. A planned rotation |
| kubelet client certificate | Short, rotates | The kubelet itself |
| K3s client and server certificates | 365 days | K3s at startup, within 120 days of expiry |
| Webhooks, ingress TLS, mesh and add-on certificates | Whatever was set | Only what you set up |

The last row causes the surprises. An expired admission webhook certificate with `failurePolicy: Fail` stops pods being created, and the error mentions the webhook, not your cluster.

## Check

```bash
sudo kubeadm certs check-expiration   # kubeadm, on each control plane node
sudo k3s certificate check --output table
```

Both read one node. Run them on every control plane node, since each has its own files.

## Renew

kubeadm, on each control plane node in turn:

```bash
sudo kubeadm certs renew all
sudo mkdir -p /etc/kubernetes/manifests-hold
sudo mv /etc/kubernetes/manifests/{kube-apiserver,kube-controller-manager,kube-scheduler,etcd}.yaml /etc/kubernetes/manifests-hold/
sleep 30
sudo mv /etc/kubernetes/manifests-hold/*.yaml /etc/kubernetes/manifests/
```

Then copy the new `admin.conf` to wherever people use it. Do one node, confirm it is healthy, then the next: stopping every etcd member at once is an outage of its own.

K3s, on each server:

```bash
sudo systemctl stop k3s
sudo k3s certificate rotate
sudo systemctl start k3s
```

A plain restart inside the 120 day window also renews. That gives a rule with arithmetic behind it: restart every server at least every 120 days, and the window cannot pass unseen. Regular patching does this for you.

## Be told

Two checks, because they fail differently. A script on each control plane node that exits non-zero within 30 days of expiry:

```bash
for f in /etc/kubernetes/pki/*.crt /etc/kubernetes/pki/etcd/*.crt; do
  openssl x509 -checkend 2592000 -noout -in "$f" >/dev/null || echo "expires within 30 days: $f"
done
```

And a probe from outside against every TLS endpoint you serve, including the API:

```bash
echo | openssl s_client -connect k8s.tiffin.internal:6443 2>/dev/null | openssl x509 -noout -enddate
```

The API server also exports `apiserver_client_certificate_expiration_seconds`, a histogram of the life left on certificates that clients present. It catches a forgotten CI credential. It says nothing about serving certificates.

```size
small: Upgrade at least twice a year and put the expiry date in a shared calendar with a month's warning.
medium: The two checks above, feeding the same alerts as everything else. Include webhook and ingress certificates.
large: An inventory of every certificate and its owner, automatic issuance with cert-manager or your CA, and a CA rotation that has been rehearsed on a test cluster.
```

## Where it still bites

A wrong clock makes valid certificates look expired or not yet valid. Renewal does not replace the CA, and a CA rotation touches every node and every client. If a kubeconfig leaks, Kubernetes has no certificate revocation list: it stays valid until it expires or you replace the CA. Give people short-lived credentials from your identity provider and keep the certificate files for emergencies.

## When to ignore this

Managed control planes rotate their own. You still own the webhooks, the ingress and anything you issued yourself.
