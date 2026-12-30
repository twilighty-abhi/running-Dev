---
title: Production and staging should differ in numbers, not in shape
summary: Lay out environments you can copy, decide between directories, workspaces and accounts, and give preview environments an end date.
level: design
minutes: 11
verified: 2026-12-31
terms: [environment, staging, workspace, account, parity, preview environment, tfvars]
models: [blast-radius, smallest-version]
check:
  - q: Staging runs one app server and no load balancer. Production runs six behind a balancer with TLS. Which bug will staging miss?
    options: ["A syntax error", "A session kept in one server's memory", "A wrong column name", "A failing unit test"]
    answer: 1
    why: With one server every request hits the same memory. Keep the shape, two servers and a balancer, and make each one small.
  - q: Why are CLI workspaces a poor way to separate production from staging?
    options: ["They are much slower to plan than directories", "One backend, so one credential reaches both", "They cannot hold different variable values", "They work only inside HCP Terraform"]
    answer: 1
    why: HashiCorp says they are not a suitable isolation mechanism for this. You also have to remember which one is selected.
  - q: What should move from staging to production during a release?
    options: ["The staging state file", "A branch merge of everything", "A version number or image digest", "Hand-copied resource settings"]
    answer: 2
    why: Promotion means the same tested artifact and module version, with each environment's own values left where they are.
sources:
  - title: "Google Cloud: Best practices for root modules"
    url: https://docs.cloud.google.com/docs/terraform/best-practices/root-modules
    note: One directory per environment calling shared modules, default workspace only
  - title: "Terraform: Workspaces"
    url: https://developer.hashicorp.com/terraform/cli/workspaces
    note: When workspaces help, and why they do not isolate credentials
  - title: "AWS: Benefits of using multiple accounts"
    url: https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/benefits-of-using-multiple-aws-accounts.html
    note: Accounts as a boundary for access, impact and service quotas
  - title: "Terraform: Stacks overview"
    url: https://developer.hashicorp.com/terraform/language/stacks
    note: Stacks are an HCP Terraform feature with one state per deployment
---
Staging exists to answer one question: will this work in production? It can only answer for the things the two have in common. A staging system with one server and no load balancer answers very few.

```predict
q: Where is the cheapest strong wall between staging and production in a public cloud?
options: ["A naming prefix such as prod- on every resource", "A separate cloud account or project", "A separate CLI workspace"]
answer: 1
why: An account has its own permissions and quotas, and nothing is shared unless you allow it. A prefix is a convention that one wrong command ignores.
```

## The layout to copy

```text
infra/
  modules/
    network/
    postgres/
    service/
  envs/
    staging/
      network/   backend.tf  main.tf  terraform.tfvars
      data/      backend.tf  main.tf  terraform.tfvars
      apps/      backend.tf  main.tf  terraform.tfvars
    prod/
      network/   backend.tf  main.tf  terraform.tfvars
      data/      backend.tf  main.tf  terraform.tfvars
      apps/      backend.tf  main.tf  terraform.tfvars
```

Each innermost directory is a root module: its own state, lock and pipeline job. `main.tf` calls modules and does little else. The differences live in two small files you can put side by side:

```hcl
# envs/staging/apps/terraform.tfvars
replicas     = 2
instance     = "small"
domain       = "staging.tiffin.example"
```

```hcl
# envs/prod/apps/terraform.tfvars
replicas     = 6
instance     = "large"
domain       = "tiffin.example"
```

`diff` on those files is your list of what you have not tested.

Why directories: the path says which environment you are in, each has its own backend, and a pipeline can be given credentials by path. The cost is a little repetition in `main.tf`. Pay it. Google's Terraform guidance recommends the same shape and only the default workspace.

## The other ways

**CLI workspaces** give one configuration several states in one backend. HashiCorp recommends them for short-lived copies, such as testing a branch, and says they are not a suitable isolation mechanism where environments need separate credentials.

**Terraform Stacks** define components once and deploy them several times, with a state per deployment. They run in HCP Terraform, so they are a choice of platform too.

**A wrapper** such as Terragrunt generates the backend and repeated blocks. Worth it at dozens of directories, not at six.

## Accounts are the wall

Put production in its own account or project. AWS's guidance lists why: tighter access, a smaller reach for any failure or breach, and separate service quotas, so that a load test in staging cannot use up production's limit. Add an account for shared things such as the image registry, and one for logs that workload teams cannot edit.

## Parity

Keep the same: the number of tiers, more than one replica, TLS, the database engine and major version, the deploy method, the probes. Let differ: size, count, data.

Do not copy production data into staging with real customers in it. Generate it, or mask it, and remember volume: a query that is fine on 1,000 rows can fail on 10 million.

## Preview environments

One per pull request is useful and leaks money. Say four are created a day, each costs 0.20 dollars an hour and lives five days because branches sit. That is 20 alive at once, about 2,880 dollars a month. A 24 hour time limit brings it to 4 alive, about 576.

So give each one an owner tag and a time to live, destroy it when the pull request closes, and run a nightly sweep for the ones that escaped.

```size
small: Production and your laptop. If you need staging, run the same Compose file or script on a second small server. One account is acceptable, two are better.
medium: The layout above, two accounts, staging the same shape as production at the smallest sizes. Preview environments for the app only, sharing staging's database.
large: An account per team per environment, created by automation with guardrails already on, and previews that route only the changed services through shared staging.
```

## Where it still bites

Some things cannot be rehearsed: production's traffic, data shape and third parties. Staging reduces surprise and does not remove it, which is why you still [roll out in stages](/learn/safe-delivery/waves-and-bake-time).

The infrastructure change itself needs a rehearsal. A database version upgrade should run in staging first, timed, on data of similar size.

## When to skip staging

A small team with fast rollback, feature flags and a canary can learn more from production than from a neglected copy of it. If nobody trusts staging, fix it or delete it. An ignored environment costs money and gives false comfort.
