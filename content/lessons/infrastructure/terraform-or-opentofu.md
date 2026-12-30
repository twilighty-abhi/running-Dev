---
title: Terraform and OpenTofu are now two dialects, so pick one per codebase
summary: Know what differs at the end of 2026, choose on licence, platform and features, and switch without surprises.
level: design
minutes: 8
verified: 2026-12-31
applies: Terraform 1.17, OpenTofu 1.13
terms: [BSL, BUSL, fork, licence, migration, state encryption]
models: [one-way-door, numbers-before-opinions]
check:
  - q: You sell an internal tool to nobody and run Terraform to manage your own production. Does the Business Source License stop you?
    options: ["Yes, any commercial use of it is barred", "No, running your own systems is permitted", "Only once you manage more than 500 resources", "Only if you publish modules that others reuse"]
    answer: 1
    why: The additional use grant allows production use and restricts hosted or embedded competing offerings. Vendors building on it are the ones who must read carefully.
  - q: A shared module must work on both tools. What is the only reliable way to know?
    options: ["Read the two changelogs", "Run CI that plans and tests it with both", "Keep it under 100 lines", "Pin both to version 1.5"]
    answer: 1
    why: The languages are diverging. A test run proves compatibility and keeps proving it after upgrades.
  - q: You want state encrypted before it leaves the machine. What is true at the end of 2026?
    options: ["Both command line tools do it", "Only OpenTofu has it built in", "Neither tool is able to do it", "Only Terraform has it built in"]
    answer: 1
    why: OpenTofu added client-side state and plan encryption in 1.7. With Terraform you encrypt at rest in the backend or HCP Terraform.
sources:
  - title: "Terraform: LICENSE"
    url: https://github.com/hashicorp/terraform/blob/main/LICENSE
    note: Business Source License 1.1 and the additional use grant
  - title: "OpenTofu: FAQ"
    url: https://opentofu.org/faq/
    note: Why the fork exists and state compatibility
  - title: "OpenTofu: Migration guide"
    url: https://opentofu.org/docs/intro/migration/migration-guide/
    note: Backup, init, verify and test steps
  - title: "Terraform 1.16 changelog"
    url: https://github.com/hashicorp/terraform/blob/v1.16/CHANGELOG.md
    note: destroy = false, import in modules and the terraform_data store block
  - title: "Terraform 1.17 changelog"
    url: https://github.com/hashicorp/terraform/blob/v1.17/CHANGELOG.md
    note: Policy general availability, minimal refresh and variables in provider requirements
  - title: "OpenTofu 1.11 release announcement"
    url: https://opentofu.org/blog/opentofu-1-11-0/
    note: Ephemeral resources, write-only attributes and the enabled meta-argument
---
In August 2023 HashiCorp moved Terraform from an open-source licence to the Business Source License. OpenTofu was forked from the last open code and is run under the Linux Foundation. Three years of separate releases later, the two read alike and do not do the same things.

For most teams either is a good choice. Running both on the same codebase is the choice to avoid.

```predict
q: A module uses the lifecycle argument enabled to switch a resource on and off. Which tool runs it?
options: ["Both", "OpenTofu", "Terraform"]
answer: 1
why: enabled arrived in OpenTofu 1.11 and is not part of Terraform's language. It is exactly the kind of small difference that breaks a shared module.
```

## What differs

| Area | Terraform | OpenTofu |
|---|---|---|
| Licence | BSL 1.1 | MPL 2.0 |
| State and plan encryption in the CLI | No | Since 1.7 |
| Variables in module source | Since 1.15 | Since 1.8, backends too |
| Provider `for_each`, `-exclude` | No | Since 1.9 |
| `enabled` on resources and modules | No | Since 1.11 |
| S3 locking with DynamoDB | Deprecated | Still supported |
| `terraform query`, actions | Since 1.14 | No equivalent command |
| Stacks and built-in policy | HCP features and Terraform Policy | Not offered |

Shared ground is wide: `moved`, `import`, `removed`, ephemeral values, write-only arguments, native S3 locking and `destroy = false` exist in both, though they arrived at different versions and can behave differently at the edges. This table ages quickly. Check the changelogs before deciding.

## How to choose

Ask three questions in order.

1. **Does the licence affect you?** Using Terraform to run your own systems is permitted by the licence's additional use grant. If you sell a product that hosts or embeds it, or your organisation requires open-source licences, that decides it.
2. **Do you want HCP Terraform?** Stacks and its policy and run features come with Terraform. Buying the platform settles the CLI.
3. **Which feature would you miss?** State encryption and early evaluation pull one way. Actions, query and vendor support pull the other.

If none of the three bites, stay where you are. A migration with no reason is all cost.

## Switching

Going from Terraform to OpenTofu is designed to be reversible while you use no tool-specific features. OpenTofu's FAQ promises compatibility with state files from Terraform up to 1.5.x. From later versions, follow the migration guide for your pair of versions and do not assume.

1. Back up state, and confirm the bucket is versioned.
2. Get an empty plan with your current tool.
3. Run `tofu init`, then `tofu plan`. Expect no changes. Explain any that appear.
4. Apply one small change on the least important state.
5. Move CI, lock files and documentation in one go for that codebase.

OpenTofu uses its own registry, so review the lock file diff. The door closes as you adopt features only one side has. After you encrypt state, Terraform cannot read it until you decrypt it again.

```size
small: Use whichever your team knows. Pin the version and move on.
medium: Standardise on one, write it in the repository, and pin it in CI and in a version file. Test shared modules with that one only.
large: Decide once for the organisation, with the legal question answered in writing. If both must live for a while, mark each codebase and test public modules against both.
```

## Where it still bites

Public modules are written against one tool and may stop working on the other after any release. OpenTofu loads a `.tofu` file in preference to a `.tf` file of the same name, which lets a module author serve both, at the price of two code paths to test.

Support also differs. Each project supports its releases for a limited time: OpenTofu says the 1.13 series is supported until August 2027. Put the upgrade on a calendar.

## When to ignore this lesson

If your infrastructure is one cloud and you use its native tool, such as CloudFormation or Bicep, neither fork is your problem.
