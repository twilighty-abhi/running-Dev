---
title: The safest cloud key in CI is the one that does not exist
summary: Replace stored keys with short-lived credentials, and write a trust condition that only your job satisfies.
level: design
minutes: 10
verified: 2026-12-31
applies: GitHub Actions on github.com, AWS IAM (December 2026)
terms: [OIDC federation, workload identity, subject claim, trust policy, SPIFFE, trusted publishing]
models: [blast-radius, chestertons-fence]
check:
  - q: A role trusts tokens whose subject matches repo:tiffin/*. What has been granted?
    options: ["Access for any job in any repository of that organisation", "Access for the deploy workflow only", "Access for Tiffin's employees", "Nothing until a key is created"]
    answer: 0
    why: The condition is the whole boundary. A wildcard over repositories lets the least protected one assume the role.
  - q: A job uses OIDC and an attacker's code runs inside it. What has federation prevented?
    options: ["Any use of the cloud role by code it did not intend", "Taking away a key to use later, but not use during this run", "The attacker's code from running on the runner at all", "The job from asking the provider for an identity token"]
    answer: 1
    why: The job can still request and use credentials while it runs. Short lives limit what can be carried away, and role permissions limit what can be done.
  - q: A new repository's deploy fails with access denied, although the trust policy matches the pattern used elsewhere. What do you check first?
    options: ["Whether the role was created in the right region", "Whether the runner's clock has drifted too far", "Whether its subject claim now carries numeric IDs", "Whether branch protection is switched on yet"]
    answer: 2
    why: Repositories created after 15 July 2026 use an immutable subject format with IDs, so patterns written for names alone do not match.
sources:
  - title: "GitHub documentation: OpenID Connect reference"
    url: https://docs.github.com/en/actions/reference/security/oidc
    note: Claims, subject formats for environments, branches and pull requests, and immutable subjects
  - title: "GitHub documentation: Configuring OpenID Connect in AWS"
    url: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
    note: Provider URL, audience, trust policy and the id-token permission
  - title: "AWS STS: AssumeRoleWithWebIdentity"
    url: https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRoleWithWebIdentity.html
    note: One hour default session, 15 minutes minimum
  - title: "Amazon EKS: Pod Identities"
    url: https://docs.aws.amazon.com/eks/latest/userguide/pod-identities.html
    note: Roles mapped to Kubernetes service accounts instead of distributed keys
  - title: "Kubernetes: Managing service accounts"
    url: https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/
    note: Projected tokens bound to a pod, one hour by default
  - title: "SPIFFE: SPIRE concepts"
    url: https://spiffe.io/docs/latest/spire-about/spire-concepts/
    note: Node and workload attestation instead of pre-shared secrets
  - title: "TanStack: npm supply chain compromise postmortem"
    url: https://tanstack.com/blog/npm-supply-chain-compromise-postmortem
    note: Publishing identity obtained inside the release run, without a stored token
---
A stored access key works for whoever holds it, from anywhere, until a person remembers to change it. Put one in your CI settings and it is one bad action or one leaked log away from a stranger.

Federation removes the stored key. The job proves who it is at the moment it runs, and receives credentials that expire by themselves.

```predict
q: A deploy job has no cloud key anywhere, in settings or in the repository. How can the cloud know it should be allowed?
options: ["It verifies a signed token that describes the job", "It trusts any request from the runner's IP address", "A person approves each call before it is made"]
answer: 0
why: The CI provider signs a statement about the job, and the cloud verifies the signature and compares the contents with a condition you wrote.
```

## The exchange

This is **OIDC federation** (OpenID Connect). The job asks its CI provider for a token. The token is signed and carries claims: who issued it, who it is for (`aud`), and what is running (`sub`), with repository, branch or environment. The cloud checks the signature against the issuer's public keys, checks the claims against your **trust policy**, and returns temporary credentials. For an AWS role these last an hour by default. The [step-by-step story](/stories/a-login-without-a-password) shows each message.

```yaml github-actions title="deploy.yml"
name: Deploy
on:
  push: { branches: [main] }
permissions:
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: arn:aws:iam::123456789012:role/tiffin-deploy
          aws-region: ap-south-1
      - run: aws sts get-caller-identity
```

`id-token: write` lets the job ask for a token. It grants nothing in the cloud by itself.

## The condition is the security

```json title="trust-policy.json"
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": { "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:tiffin/checkout:environment:production"
    } }
  }]
}
```

- **Name the repository and one context.** Never end the condition with a wildcard that spans repositories.
- **Know that an environment replaces the branch in `sub`.** With `environment: production`, the subject names the environment and no branch. So restrict which branches may use that environment, and who approves it, in the repository settings.
- **Separate roles.** Pull request jobs, if they need the cloud at all, get a read-only role. Each environment gets its own.
- **Check the format.** Repositories created, renamed or transferred after 15 July 2026 use subjects with numeric IDs, such as `repo:tiffin@123/checkout@456:environment:production`, so a recycled name cannot inherit your trust. Older repositories keep the old form unless opted in. GitHub Enterprise Server does not have the new form.

The same exchange publishes packages: npm and PyPI call it **trusted publishing**. After moving, delete the old tokens. A stored token left behind is still a way in.

## Inside the cluster and between services

Software needs identity at run time too. On managed Kubernetes, map a cloud role to a service account (EKS Pod Identity, GKE Workload Identity Federation and their equivalents), so the pod gets temporary credentials and no key is mounted. Kubernetes service account tokens are now bound to a pod and last an hour by default, refreshed by the kubelet. Set `automountServiceAccountToken: false` where the pod never calls the API.

Across clouds and data centres, **SPIFFE** is the standard for workload names, and SPIRE implements it: an agent verifies what a process is, from facts about its node and container, then hands it a short-lived identity. Nothing has to be planted first.

```size
small: Do CI-to-cloud federation today. It is an hour of work and removes your most dangerous secret.
medium: One role per repository and environment, trust policies in code and reviewed, and pod identity for workloads.
large: Generate trust policies from a template, forbid creating long-lived access keys by organisation policy, and alert when a role is assumed from an unexpected repository or workflow.
```

## Where it still bites

Code inside a trusted job can use what the job can use. In May 2026 the TanStack attackers never needed a stored npm token: their code ran in the release run and obtained the publishing identity itself. Narrow permissions and a clean release job still matter.

You have also moved the trust. The CI provider now vouches for your jobs, and anyone who can edit a workflow on a trusted branch can use the role. Protect workflow files with code owners.

Some things do not speak OIDC. Those keys go in [a secret store](/learn/security/secrets), with an owner and a rotation date.

## When to skip it

There is little reason to skip it where both ends support it. Where a vendor offers only static keys, do not build a token broker to imitate federation for one integration. Store the key well and scope it hard.
