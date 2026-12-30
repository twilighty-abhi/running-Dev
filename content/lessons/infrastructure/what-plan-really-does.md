---
title: A plan is a forecast, so read it for what it cannot know
summary: Read a plan in the right order, understand why apply takes as long as it does, and know which failures a clean plan will not show.
level: operate
minutes: 9
verified: 2026-12-31
applies: Terraform 1.17, OpenTofu 1.13
terms: [plan, apply, refresh, dependency graph, known after apply, forces replacement, parallelism]
models: [follow-one-request, find-the-constraint]
check:
  - q: A plan ends with "Plan 2 to add, 0 to change, 2 to destroy", but you only changed one argument. What do you look for first?
    options: ["The provider version", "Lines marked -/+ and the comment forces replacement", "The number of resources in state", "The order of resources"]
    answer: 1
    why: A replacement counts as one destroy and one add. The attribute marked forces replacement says why, and tells you which dependants follow.
  - q: You reviewed a saved plan an hour ago. Since then a colleague applied another change to the same state. What happens when you apply your plan file?
    options: ["It applies your old plan anyway", "It merges both changes", "It is refused as stale", "It silently re-plans and applies"]
    answer: 2
    why: The plan records the state it was made from. If the state has moved on, the tool refuses it, and you plan and review again.
  - q: Why can an apply of five resources take longer than an apply of fifty?
    options: ["Small applies are not parallel", "Time follows the longest chain of dependencies", "State is written only at the end", "Five is below the parallelism limit"]
    answer: 1
    why: Independent resources run at once. A slow database that others wait for sets the time, however few resources there are.
sources:
  - title: "Terraform: plan command"
    url: https://developer.hashicorp.com/terraform/cli/commands/plan
    note: The three planning steps, plan symbols, refresh flags, -target, saved plans and parallelism
  - title: "Terraform: Dependency graph"
    url: https://developer.hashicorp.com/terraform/internals/graph
    note: Graph nodes, parallel walk and the default of 10
  - title: "OpenTofu 1.13 release announcement"
    url: https://opentofu.org/blog/opentofu-1-13-0/
    note: Unknown values, and functions that give planning hints
---
`terraform plan` and `tofu plan` answer one question: given what I can see now, what would I do? Everything that changes afterwards, and everything only the cloud knows, is outside the answer.

```predict
q: You change one setting that names the engine version of a resource. The provider cannot change it in place. What does the plan do to a file that embeds that resource's ID?
options: ["Leaves it alone, since its code did not change", "Changes it too, with a value not yet known", "Fails the plan because the ID is missing"]
answer: 1
why: The new object gets a new ID that does not exist yet. Everything built from it becomes unknown, and the change spreads along the dependency graph.
```

## What happens when you press enter

1. **Read state.** The tool loads its record of what it manages.
2. **Refresh.** It asks the provider about each of those objects.
3. **Diff.** It compares your configuration with what it found.
4. **Propose.** It lists create, update, replace and destroy.

Refresh costs one or more API calls per object. That is why a state with 2,000 resources plans slowly even when you changed one line. `-refresh=false` skips it, and the documentation warns that the plan can then be incomplete or wrong. Terraform 1.17 added `-minimal-refresh`, which refreshes only resources that have proposed changes, with the same warning: a change made outside the tool to anything else goes unseen.

## Read it backwards

Start with the last line. Then search for `destroy` and `-/+`. Read those resources before anything else. Here is a real OpenTofu 1.13 plan, trimmed, after one setting changed:

```text
  # local_file.conf must be replaced
-/+ resource "local_file" "conf" {
      ~ content = <<-EOT # forces replacement
  # random_pet.db must be replaced
-/+ resource "random_pet" "db" {
      ~ id      = "distinct-feline" -> (known after apply)
      ~ keepers = { # forces replacement
          ~ "engine" = "postgres-17" -> "postgres-18"

Plan: 2 to add, 0 to change, 2 to destroy.
```

Only one thing was edited. The file was replaced because it contains the name that is about to change. Put a database where the random name is and a connection string where the file is, and you can see why people read `forces replacement` twice.

## The graph sets the speed

References between resources become edges. The tool walks the graph and starts each node once everything it depends on is done, 10 at a time by default. So apply time follows the longest chain, not the resource count.

Suppose a network takes 3 minutes, a database 15, an app 2, and thirty DNS records a few seconds each. The chain network, database, app takes 3 + 15 + 2 = 20 minutes. The records hardly register. Raising `-parallelism` will not shorten the chain, and it can get you throttled by the provider's API.

## Unknown is normal, until it blocks you

`(known after apply)` marks a value that does not exist yet. It becomes a problem when the tool needs it to decide how many things to create: `count` and `for_each` must be known at plan time. Build keys from names you choose, not from IDs the cloud assigns. OpenTofu 1.13 added `convert` and the `assume...` functions so that module authors can promise something about an unknown value, which narrows the guesswork.

## What a clean plan does not tell you

- **That apply will work.** Quotas, permissions on write calls, names already taken and capacity shortages appear only when the call is made.
- **How long a change hurts.** An update in place can still restart a database.
- **What it does to data.** The plan says replace. It does not say your rows are gone.
- **Anything about objects it does not manage.** See [desired state](/learn/infrastructure/desired-state).

Avoid `-target` as a habit. It plans only the objects you name and their dependencies, and the documentation reserves it for exceptional cases because drift can hide outside it.

In a pipeline, save the plan with `-out` and apply that file. A plan made from state that has since changed is refused with `Saved plan is stale`, which is the tool protecting you. [Plan on pull request](/learn/infrastructure/plan-on-pull-request) builds on this.

```size
small: Run plan, read the destroy and replace lines, apply from the same terminal. Never pass -auto-approve on anything that holds data.
medium: Plan in CI on every pull request and post the summary. Apply the saved plan file, so that what was reviewed is what runs.
large: Parse the JSON form of the plan and block or escalate any delete of a stateful type. People stop reading long plans, and machines do not.
```

## Where it still bites

The provider decides what forces replacement, and a provider upgrade can change defaults or behaviour. Upgrade providers in their own pull request, one state at a time, so that the plan has a single cause.

## When not to worry

For a small stack that nobody depends on yet, such as a preview environment you will destroy tonight, reading every line is a waste. Save the care for state that holds data or serves people.
