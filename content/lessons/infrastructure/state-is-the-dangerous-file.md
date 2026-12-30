---
title: Whoever holds the state file holds your infrastructure
summary: Store state so that it survives a lost laptop, two people at once and a leaked bucket, and know how to get it back.
level: operate
minutes: 11
verified: 2026-12-31
applies: Terraform 1.17, OpenTofu 1.13
terms: [state, backend, locking, use_lockfile, ephemeral, write-only, state encryption, force-unlock]
models: [blast-radius, replication-is-not-backup]
check:
  - q: A plan on a new laptop wants to create every resource, although production is running. What is the most likely cause?
    options: ["The provider is broken", "The tool is reading an empty or wrong state", "Someone deleted production", "The plan is using -refresh=false"]
    answer: 1
    why: With no record of what it manages, the tool believes nothing exists. Stop, do not apply, and find the right state.
  - q: A database password is a variable marked sensitive and passed to a normal resource argument. Where is it readable?
    options: ["Nowhere", "Only in the terminal output", "In the state file and in saved plan files", "Only in the provider's memory"]
    answer: 2
    why: sensitive hides the value on screen. It is still written to state and plan files. Ephemeral values and write-only arguments are what keep it out.
  - q: A CI job was killed and the state stays locked. What do you do before force-unlock?
    options: ["Delete the state and import again", "Confirm that no run is still alive", "Run apply once with -lock=false", "Wait a day for the lock to expire"]
    answer: 1
    why: Unlocking while another run is writing gives you two writers. Prove the holder is dead first, then unlock with its ID and plan.
sources:
  - title: "Terraform: S3 backend"
    url: https://developer.hashicorp.com/terraform/language/backend/s3
    note: use_lockfile, the deprecation of DynamoDB locking, IAM permissions and bucket versioning
  - title: "OpenTofu: S3 backend"
    url: https://opentofu.org/docs/language/settings/backends/s3/
    note: Native and DynamoDB locking both supported
  - title: "Terraform: Manage sensitive data"
    url: https://developer.hashicorp.com/terraform/language/manage-sensitive-data
    note: sensitive against ephemeral and write-only, and the versions that added them
  - title: "OpenTofu: State and plan encryption"
    url: https://opentofu.org/docs/language/state/encryption/
    note: Key providers, fallback for migration, and what encryption does not protect against
  - title: "Alexey Grigorev: How I Dropped Our Production Database"
    url: https://aishippingblog.com/p/how-i-dropped-our-production-database
    note: A first-hand account of a stale state file, an agent and a destroy
---
The state file maps each line of your code to a real object. It often contains passwords. A tool with a stale copy of it will confidently plan the wrong thing, including the destruction of production.

Treat it like a production database that happens to be one file.

```predict
q: Automated database backups are on. Someone destroys the database with your infrastructure tool. Are the automated backups still there?
options: ["Yes, backups outlive the database", "Not necessarily, it depends on settings", "No provider deletes backups"]
answer: 1
why: In the AWS provider, delete_automated_backups defaults to true, so deleting the instance removes them unless you set otherwise.
```

## A real chain of events

In February 2026 Alexey Grigorev, who runs DataTalks.Club, published an account of losing its course platform's production. The state file was on an old computer. A plan run without it wanted to create everything, and part of that was applied before it was stopped. While an AI coding agent cleaned up the duplicates, an archive holding the old state replaced the current one, and `terraform destroy` ran. The database and its automated snapshots went. By his account, AWS support restored a snapshot it still held about 24 hours later.

The agent ran the command. The causes were older: local state, a command allowed to run without a person reading it, deletion protection off, and backups with the same lifetime as the thing they backed up.

## A backend that survives people

```hcl
terraform {
  backend "s3" {
    bucket       = "tiffin-state-prod"
    key          = "data/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

Three things matter here.

- **Versioning on the bucket.** It is your way back from a bad write. Terraform's documentation strongly recommends it.
- **A lock.** `use_lockfile` writes `terraform.tfstate.tflock` beside the state, so the role needs get, put and delete on that object. It is off unless you ask. Terraform has deprecated DynamoDB locking and will remove it. OpenTofu says it has no plan to deprecate either.
- **Narrow access.** Read access to state is read access to its secrets. Give the production bucket its own account or at least its own role.

## Keeping secrets out

`sensitive = true` hides a value on the screen and nothing more. The value is still in state, and in cleartext in a saved plan file.

Ephemeral values are never written to either. You get them through `ephemeral` variables and resources, and you hand them to a resource through a write-only argument such as `password_wo`, with `password_wo_version` to say when it changed. Terraform added ephemeral values in 1.10 and write-only arguments in 1.11. OpenTofu added both in 1.11. The provider has to offer the write-only argument, so check yours.

OpenTofu can also encrypt state and plan files before they reach the backend, with a passphrase or a cloud key service. Read its warnings first. Lose the key and the state is unreadable. It does not protect against deletion, against someone feeding you an older state, or against the person running the command.

```hcl
terraform {
  encryption {
    key_provider "aws_kms" "state" {
      kms_key_id = "alias/tofu-state-data-prod"
      region     = "ap-south-1"
      key_spec   = "AES_256"
    }
    method "aes_gcm" "state" {
      keys = key_provider.aws_kms.state
    }
    state {
      method = method.aes_gcm.state
    }
  }
}
```

For a state that is already in plain text, this block alone will fail. The documentation has a `fallback` to an `unencrypted` method for the changeover.

## Getting it back

Practise this once while nothing is wrong.

1. Stop the pipelines for that state.
2. Save what is there now: `terraform state pull > broken.tfstate`.
3. Restore the previous object version in the bucket.
4. Run plan. An empty plan, or one you can explain line by line, means you are back.

If no version survives, you rebuild state by [importing](/learn/infrastructure/refactor-without-destroying) each object. It is slow and safe. Applying instead would create duplicates beside the originals.

`force-unlock` is for a lock whose owner is dead. Check the CI history first, then pass the lock ID from the error.

```size
small: A versioned bucket with locking, even for one person. A laptop is not a backend. Turn on deletion protection for the database, in the cloud and not only in code.
medium: One state per layer and environment, the production bucket readable only by the pipeline and an emergency role, and a restore of state rehearsed once a year.
large: Encrypt state with per-state keys, send bucket access logs to an account the platform team cannot edit, and alert on any human read of production state.
```

## Where it still bites

Versioning restores the file, not the world. If resources were destroyed, the old state points at objects that are gone, and data comes back only from [a backup you have restored](/learn/databases/backups-you-have-restored), kept where the destroy cannot reach.

## When you can ignore much of this

A personal sandbox with nothing to lose can keep local state. Delete it all when you finish, so that nobody inherits it.
