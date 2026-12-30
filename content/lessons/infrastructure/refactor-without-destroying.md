---
title: A rename is a delete unless you say otherwise
summary: Rename, move, adopt and hand over resources with a routine that ends in zero destroys.
level: operate
minutes: 9
verified: 2026-12-31
applies: Terraform 1.17, OpenTofu 1.13
terms: [moved block, import block, removed block, prevent_destroy, deletion protection, state mv]
models: [one-way-door, one-change-at-a-time]
check:
  - q: You rename aws_db_instance.db to aws_db_instance.orders and add nothing else. What does the plan propose?
    options: ["A rename of the database in place", "One destroy and one create", "No changes, since the settings match", "An import of the existing database"]
    answer: 1
    why: The address is how the tool knows an object. A new address looks like a new resource, and the old one looks deleted.
  - q: A resource has prevent_destroy set. A colleague deletes its whole resource block. What happens?
    options: ["The plan is refused", "The resource is planned for destruction", "It is forgotten and kept", "The provider asks for confirmation"]
    answer: 1
    why: The setting lives in the block that was deleted. Only cloud-side deletion protection still stands, and a removed block is how you forget a resource safely.
  - q: You are handing a bucket to another team's state. What goes in your configuration?
    options: ["A moved block", "A removed block with destroy set to false", "ignore_changes on every argument", "Nothing, just delete the block"]
    answer: 1
    why: It drops the object from your state and leaves it running, in a reviewed plan. The other team then adds an import block.
sources:
  - title: "Terraform: Refactoring with moved blocks"
    url: https://developer.hashicorp.com/terraform/language/modules/develop/refactoring
    note: moved for renames, count and for_each, and why removing one is a breaking change
  - title: "Terraform: removed block reference"
    url: https://developer.hashicorp.com/terraform/language/block/removed
    note: destroy set to false forgets a resource without deleting it
  - title: "Terraform: Import resources overview"
    url: https://developer.hashicorp.com/terraform/language/import
    note: import blocks, generate-config-out and bulk queries
  - title: "Terraform: lifecycle meta-argument"
    url: https://developer.hashicorp.com/terraform/language/meta-arguments/lifecycle
    note: prevent_destroy does not protect a resource whose block is removed
---
Tidying code feels harmless. In Terraform and OpenTofu the name of a block is the identity of a real object, so changing the name says "destroy that, create this".

```predict
q: You wrap an existing resource in a module, with identical arguments. What does the next plan want to do?
options: ["Nothing, because no argument changed", "Destroy it, then create it in the module", "Update its tags to record the module"]
answer: 1
why: The address changed from aws_db_instance.db to module.data.aws_db_instance.db. Without a moved block, those are two different resources.
```

## Four tools, all in code

| You want to | Use | Destroys |
|---|---|---|
| Rename or move | `moved` | Nothing |
| Adopt something that exists | `import` | Nothing |
| Stop managing, keep it running | `removed` with `destroy = false` | Nothing |
| Stop an accidental delete | `prevent_destroy` and cloud protection | Refused |

```hcl
moved {
  from = random_pet.db
  to   = random_pet.primary
}

removed {
  from = random_password.db
  lifecycle { destroy = false }
}

import {
  to = aws_s3_bucket.invoices
  id = "tiffin-invoices"
}
```

These go through review and appear in the plan, which `terraform state mv` and `state rm` do not. Real OpenTofu output for the first two:

```text
  # random_pet.db has moved to random_pet.primary
Plan: 0 to add, 0 to change, 0 to destroy.

  # random_password.db will be removed from the OpenTofu state but will not be destroyed
Plan: 0 to add, 0 to change, 0 to destroy, 1 to forget.
```

`moved` also covers going from one instance to `for_each`, by moving `x` to `x["small"]`. Keep the blocks in shared modules. Removing one breaks callers who have not applied it yet.

For imports, write the `import` block and let `plan -generate-config-out=generated.tf` draft the resource, then edit it until the plan shows no changes. Terraform can also search a provider for unmanaged objects with `terraform query`, where the provider supports it, and 1.16 allows `import` blocks inside modules.

## The routine

1. Start from an empty plan. If there is drift, deal with it first, or you cannot tell your change from the noise.
2. Change structure only. No new settings in the same pull request.
3. Add `moved`, `import` or `removed` blocks.
4. Plan every environment. The success test is **0 to destroy**, and ideally nothing added or changed.
5. Apply to the least important environment first.

## Guards, and their limits

```hcl
resource "aws_db_instance" "orders" {
  # other arguments
  deletion_protection = true
  lifecycle {
    prevent_destroy = true
  }
}
```

`prevent_destroy` rejects any plan that would destroy the object, replacements included:

```text
Error: Resource instance cannot be destroyed
```

It has a hole: delete the block and the setting goes with it. `deletion_protection` lives in the cloud and refuses the API call whoever makes it. Use both on data. OpenTofu 1.12 lets `prevent_destroy` depend on a variable, so a shared module can protect production and leave development disposable. Both tools also offer `destroy = false` in `lifecycle`, which forgets an object instead of destroying it.

```size
small: Turn on deletion protection for the database and read plans. That covers nearly all of the risk.
medium: Require an explicit approval for any plan with a destroy, and prevent_destroy on every store of data.
large: A policy that fails a plan deleting a stateful type unless an approved exception names it. Module releases carry their own moved blocks and a test that upgrading gives no destroys.
```

## Where it still bites

A `moved` block cannot turn a resource into a data source, and moving between resource types works only where the provider supports it. Moving between two states is two steps, `removed` then `import`, with a moment when nobody manages the object. Freeze both pipelines for that moment.

Some changes force replacement whatever you write, because the cloud cannot alter the setting. That is a data migration, not a refactor. See [expand and contract](/learn/databases/expand-and-contract).

## When to skip the refactor

A badly named resource that works is a cosmetic problem. If the refactor touches data and buys only tidiness, the right change may be a comment.
