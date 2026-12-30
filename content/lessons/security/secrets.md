---
title: Deleting the commit does nothing, so make the secret stop working
summary: Respond to a leaked secret in the right order, and choose storage that makes the next leak matter less.
level: diagnose
minutes: 11
verified: 2026-12-31
terms: [secret store, dynamic secret, rotation, revocation, push protection]
models: [undo-first, one-way-door]
check:
  - q: A key was pushed to a public repository ten minutes ago and checkout uses it. Nothing suggests it has been used yet. What is the best order?
    options: ["Delete the commit, then watch", "Put a new credential into checkout, switch the old key off, then read the audit log", "Make the repository private and rotate next week", "Delete the key at once and then find out who uses it"]
    answer: 1
    why: The key must stop working, and doing the swap first avoids an outage you cause yourself. If it is already being abused, switch it off first and accept the outage.
  - q: The leaked key is now off. New machines are still starting in your account. What is the likely reason?
    options: ["Switching a key off takes a day to apply", "The audit log is showing old entries", "The key was used to create another way in", "The autoscaler is replacing lost machines"]
    answer: 2
    why: Anything the key could create outlives it. Find what it made and remove that too.
  - q: What does base64 in a Kubernetes Secret protect against?
    options: ["Reading of the value by anyone with access to etcd", "Pods in other namespaces mounting the Secret", "The value appearing by accident in application logs", "Nothing, it is an encoding that anyone can reverse"]
    answer: 3
    why: Anyone with the value can decode it. Protection comes from access control and encryption at rest.
sources:
  - title: "GitHub documentation: Removing sensitive data from a repository"
    url: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
    note: Revoke or rotate first; rewritten history remains in clones, forks and caches
  - title: "AWS IAM: Disabling permissions for temporary security credentials"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_disable-perms.html
    note: Sessions stay valid until expiry unless revoked or permissions removed
  - title: "Cloudflare: Thanksgiving 2023 security incident"
    url: https://blog.cloudflare.com/thanksgiving-2023-security-incident
    note: One token and three accounts believed unused were not rotated
  - title: "HashiCorp Vault: Database secrets engine"
    url: https://developer.hashicorp.com/vault/docs/secrets/databases
    note: Per client credentials with a default and maximum lifetime
  - title: "HashiCorp Vault: Lease, renew, and revoke"
    url: https://developer.hashicorp.com/vault/docs/concepts/lease
    note: Revoking a lease invalidates the secret at once
  - title: "Kubernetes: Good practices for Secrets"
    url: https://kubernetes.io/docs/concepts/security/secrets-good-practices/
    note: Base64, encryption at rest, and who can read a Secret
  - title: "GitGuardian: The State of Secrets Sprawl 2026"
    url: https://blog.gitguardian.com/the-state-of-secrets-sprawl-2026/
    note: Vendor data on new and still valid leaked secrets
---
Once a secret has been somewhere it should not be, you cannot take the knowledge back. Force-pushing removes it from your page and leaves it in clones, forks and cached views. The one thing you control is whether it still works.

So the first move is at the system that accepts the secret, not at the place that leaked it.

```predict
q: A cloud key is public. You delete the commit and force-push within two minutes. Is the key safe?
options: ["No, assume it was copied, and switch it off", "Yes, nobody could be that fast", "Yes, if the repository is small"]
answer: 0
why: GitHub's own instructions say to revoke or rotate first, and that once a secret is revoked you generally do not need to rewrite history at all.
```

## The order

The [live incident](/incident/leaked-key) plays this out. A key is public, checkout depends on it, and strange machines are starting.

1. **Give the service a new credential.** Ninety seconds now avoids an outage you would cause.
2. **Switch the old one off.** Deactivate before you delete, so a mistake can be undone and the record stays.
3. **Read what it did,** in every region. Remove new users, keys, roles, machines and scheduled jobs.
4. **Then clean up** the repository, if it is worth it.

If the intruder is moving fast, swap steps 1 and 2 and take the outage. A few minutes without checkout costs less than a deleted database. Killing the strange machines alone changes nothing while the thing that creates them is alive.

Temporary credentials need their own step. They stay valid until they expire unless you revoke the role's sessions or remove its permissions.

## Prefer, in this order

1. **No secret.** [Workload identity](/learn/security/no-stored-keys).
2. **A dynamic secret,** made for one client and short lived. Vault and OpenBao can create a database user per application instance; the documented example role uses 1 hour, at most 24. Revoke the lease and the user is gone.
3. **A stored secret rotated by a machine.**
4. **A stored secret rotated by a person,** with a date and a name.
5. **A secret in code, chat or an image.** This is a leak that has not been noticed.

GitGuardian, a vendor of scanning, counted about 28.65 million new hardcoded secrets in public GitHub commits in 2025, and found that 64 percent of those confirmed valid in 2022 still worked in January 2026. Rotation is the part people skip.

## Rotate with two valid versions

Create the new one, deliver it, confirm from logs that traffic uses it, then revoke the old. A system that allows only one live password makes every rotation a small outage, so people avoid rotating.

And "nobody uses this one" is a claim to check in logs. After the Okta support breach, Cloudflare left one token and three service accounts unrotated because they were thought unused. In November 2023 they were the way in.

## In Kubernetes

A Secret is base64, which is not encryption. Turn on encryption at rest, restrict `get` and `list` (list returns the contents), and remember that anyone who can create a pod in a namespace can read any Secret there by mounting it.

Keep the source of truth outside the cluster where you can: the External Secrets Operator copies from a cloud secret manager or Vault, and the Secrets Store CSI driver mounts values as files. Files can be refreshed and permissioned. Environment variables tend to turn up in crash reports and child processes.

A secret store sits on your startup path. If it is down, restarts and deploys may fail, so give it backups and a tested restore.

```size
small: Turn on push protection, keep secrets in the platform's secret settings and out of Git, and write down where each one is used.
medium: One secret manager, automatic rotation for database passwords, encryption at rest, and an inventory with owners and last-used dates.
large: Dynamic credentials for data stores, no standing human access to values, and a rehearsed mass rotation with the order of dependencies written down.
```

## Where it still bites

Secrets leak outside code. GitGuardian reports that 28 percent of incidents started in places like chat and ticket systems. A scanner that reads only repositories misses them.

A dynamic secret changes under a running application. Connection pools must reconnect with the new credential, and many do not until tested.

## When to skip it

Do not run Vault for one application and five passwords. A cloud secret manager, or your platform's encrypted settings, is less to operate and fails less often than a store you half understand. The order of response still applies from the first day.
