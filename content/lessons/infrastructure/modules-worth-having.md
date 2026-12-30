---
title: A good module is a decision, not a wrapper
summary: Decide what deserves to be a module, how to version it, and when copying twenty lines is the better engineering.
level: design
minutes: 9
verified: 2026-12-31
applies: Terraform 1.17, OpenTofu 1.13
terms: [module, root module, versioning, lock file, composition]
models: [chestertons-fence, smallest-version]
check:
  - q: A module wraps one storage bucket resource and exposes all of its arguments as variables. What should you do?
    options: ["Add more variables", "Publish it to a registry", "Use the resource directly", "Turn it into a root module"]
    answer: 2
    why: It adds a layer to learn and upgrade and takes no decision for the caller. A module earns its place by saying how things are done here.
  - q: A module source is a Git URL with no ref. What is the risk?
    options: ["The default branch can change under you", "Git sources cannot have variables", "The lock file blocks updates", "Plans will not refresh"]
    answer: 0
    why: Without ref, the default branch is cloned. The next init on a new machine can bring different code into an unchanged configuration.
  - q: Your .terraform.lock.hcl is committed. What does it pin?
    options: ["Modules and providers", "Providers only", "Only the CLI version", "Nothing until you run apply"]
    answer: 1
    why: The dependency lock file records provider selections and checksums. Remote module versions are not remembered, so pin them in the module block.
sources:
  - title: "Terraform: Creating modules"
    url: https://developer.hashicorp.com/terraform/language/modules/develop
    note: A module should raise the level of abstraction, thin wrappers are discouraged, keep the tree flat
  - title: "Terraform: Dependency lock file"
    url: https://developer.hashicorp.com/terraform/language/files/dependency-lock
    note: The lock file covers providers and not remote modules
  - title: "Terraform: Module sources"
    url: https://developer.hashicorp.com/terraform/language/modules/sources
    note: The ref argument for Git sources and default branch behaviour
---
The first module most teams write is a wrapper: one resource, every argument passed through. It removes no decision and adds a repository, a version number and a place to hunt when something breaks.

A module is worth having when it says "this is how we run Postgres", and the caller does not have to think about the rest.

```predict
q: Two teams each need a database. Which module interface helps them more?
options: ["One variable per argument of the database resource", "Name, size and environment, the rest decided inside", "One free-form map passed straight to the resource"]
answer: 1
why: The second one carries your standards. A caller cannot forget deletion protection, because they were never asked.
```

## What goes inside

```hcl
variable "name" { type = string }
variable "size" {
  type = string
  validation {
    condition     = contains(["small", "medium", "large"], var.size)
    error_message = "size must be small, medium or large."
  }
}
variable "environment" { type = string }

locals {
  class = { small = "db.t4g.micro", medium = "db.m7g.large", large = "db.r7g.2xlarge" }
  prod  = var.environment == "prod"
}

resource "aws_db_instance" "this" {
  identifier                  = "${var.name}-${var.environment}"
  engine                      = "postgres"
  instance_class              = local.class[var.size]
  allocated_storage           = local.prod ? 100 : 20
  storage_encrypted           = true
  deletion_protection         = local.prod
  backup_retention_period     = local.prod ? 14 : 1
  delete_automated_backups    = !local.prod
  skip_final_snapshot         = !local.prod
  final_snapshot_identifier   = local.prod ? "${var.name}-final" : null
  username                    = "app"
  manage_master_user_password = true
}
```

Three inputs, and the choices that hurt when forgotten are already made. A real one also sets subnets and security groups.

The signs of a good module: a name that is not the resource's name, safe defaults, a small set of outputs that callers use, and validation that fails at plan time with a message that says what to do. Do not configure providers inside it, and keep the tree flat. Compose several modules side by side in the root module instead of nesting them five deep.

## Version it like a library

Callers pin, and upgrade when they choose.

```hcl
module "db" {
  source = "git::https://github.com/tiffin/infra-modules.git//postgres?ref=postgres-v2.3.0"
  name   = "orders"
  size   = "medium"
  environment = "prod"
}
```

Without `ref`, you get whatever the default branch holds today. The `.terraform.lock.hcl` file pins providers and not modules, so this line is the only thing that fixes the module version. A tag can be moved, so protect tags, or pin to a commit hash where that matters.

A module release can replace a resource in someone else's production. So treat a rename or a changed default like a breaking API change: ship a `moved` block with it, write it in the changelog, and raise the major version.

## When copying wins

Suppose two services need a queue with an alarm, about 20 lines. As a module it needs a repository or folder, a variable for each difference, a release, and two upgrade pull requests for every change. Copied, each team edits its own 20 lines.

Copy while there are two users and the shape is still moving. Extract at the third, when you know which parts differ. A wrong abstraction costs more than a repeated block, because every caller's special case becomes a flag, and a module with 40 flags is a second programming language.

```size
small: No modules of your own. Plain resources, and a well-known registry module for the fiddly parts such as the network, pinned to an exact version.
medium: A folder of three to six modules in the same repository, referenced by relative path, so that a change and its callers are one pull request.
large: A separate modules repository with tagged releases, tests that apply each module in a scratch account, an owner for each, and a report of who is on which version.
```

## Where it still bites

A module hides detail from the writer, not from the person on call. When the database is slow at 3 a.m., someone must read through the abstraction. Keep modules short enough to read.

Old versions linger. Ten teams on five versions of one module means five sets of behaviour. Count them, and retire versions with a date.

## When to ignore this lesson

If a regulator or a security team requires that nobody creates a raw bucket, a thin wrapper with enforced settings earns its keep. Even then, a policy check is often the better tool, because it also catches the people who did not use your module. See [policy as code](/learn/infrastructure/policy-as-code).
