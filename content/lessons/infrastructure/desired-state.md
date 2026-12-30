---
title: A declarative tool only keeps promises about the things it can see
summary: Predict what a re-run will repair, what it will miss, and which parts of your system should be replaced rather than repaired.
level: design
minutes: 9
verified: 2026-12-31
terms: [declarative, idempotent, convergence, drift, immutable, mutable, snowflake]
models: [smallest-version, what-changed]
check:
  - q: A script creates a server, then a DNS record. It fails between the two, and you run it again. It has no checks. What is the likely result?
    options: ["It resumes at the DNS step", "It creates a second server", "It deletes the first server and starts over", "Nothing happens"]
    answer: 1
    why: A list of steps has no memory of what already exists, so it repeats them. A declarative tool compares the wanted result with its record and the real world, and creates only what is missing.
  - q: Someone opens port 22 to the world by adding a new firewall rule by hand. Your code declares the firewall but not that rule, and each rule is a separate resource. What does the next plan say?
    options: ["It will remove the new rule on apply", "It may well report no changes at all", "It refuses to run until you import it", "It replaces the whole firewall to clean up"]
    answer: 1
    why: The tool checks the objects it tracks. An object that was never declared or imported is invisible to it. Audit logs and cloud-side policy catch what a plan cannot.
  - q: A fleet of web servers is patched by replacing them from a new image. What must still be changed in place?
    options: ["Nothing at all", "The load balancer and DNS", "Stores that hold data", "The image registry itself"]
    answer: 2
    why: You can throw away a machine that holds nothing you cannot lose. Data has to survive the change, so it is migrated, not replaced.
sources:
  - title: "Ansible: Introduction to playbooks, desired state and idempotency"
    url: https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_intro.html
    note: Definition of idempotent modules, and the warning that not every module or playbook is
  - title: "Terraform: plan command"
    url: https://developer.hashicorp.com/terraform/cli/commands/plan
    note: What a plan compares, refresh-only mode and detailed exit codes
  - title: "Martin Fowler: Snowflake Server"
    url: https://martinfowler.com/bliki/SnowflakeServer.html
    note: Why hand-configured servers are hard to reproduce and change
  - title: "Kubernetes: Server-Side Apply"
    url: https://kubernetes.io/docs/reference/using-api/server-side-apply/
    note: Field ownership between several writers
---
The promise of infrastructure as code is that you write what you want and the tool makes it so. The promise has edges. A tool can only compare the things it knows about, and it can only repair what it is allowed to own.

Knowing where those edges are is most of the skill.

```predict
q: Your code declares three servers. Someone creates a fourth by hand in the cloud console. You run plan. What does it say about the fourth?
options: ["It will be destroyed", "It will be adopted into state", "Nothing at all"]
answer: 2
why: Nothing tracks the fourth server, so nothing is compared. It will run, and bill you, until someone finds it another way.
```

## Steps or a result

A script states steps: create a server, then a record, then a rule. It is easy to read and it does the same thing every time you run it, which is the problem when half of it already happened.

A declarative tool states a result: these three things exist with these settings. It works out the steps by comparing three pictures.

1. **Declared:** your code.
2. **Recorded:** what the tool remembers it created. In Terraform and OpenTofu this is the state file. Kubernetes keeps both the request and the status in its API.
3. **Real:** what the provider reports when asked.

Every surprise in this part of the course is a disagreement between two of the three.

## Idempotent is the property you are buying

Idempotent means that running twice has the same effect as running once. It gives you a recovery method. When an apply fails halfway, what succeeded is recorded, and you run it again. There is no automatic undo: Terraform does not roll back a failed apply.

The property is not free. Ansible's documentation says that most of its modules check before they act, and that not all modules or playbooks do. A `shell` task that appends a line to a file appends it every time. If you write your own steps, make each one check first.

```scene
caption: A re-run works only for what connects all three pictures.
nodes:
  code: { k: repo, at: [1, 7], n: Declared, sub: in Git }
  tool: { k: control, at: [5, 7], n: Plan, sub: compares }
  state: { k: disk, at: [5, 1], n: Recorded, sub: state file }
  real: { k: server, at: [10, 7], n: Real, sub: your cloud }
  extra: { k: server, at: [10, 13], n: Made by hand, s: ghost, tag: invisible }
links: [[code, tool], [state, tool], [real, tool]]
```

## Drift needs a decision, not a reflex

Drift is the gap between declared and real. It comes from a console edit during an incident, a second system that writes the same field, or a provider changing a default. You have three honest answers.

| Answer | When it is right |
|---|---|
| Revert: apply the code | The change was a mistake |
| Adopt: put it in the code | The change was right, such as an emergency fix |
| Cede: stop managing that field | Another system owns it, such as an autoscaler setting a count |

The rule that prevents most drift fights is one writer per field. In Kubernetes, server-side apply records which manager owns each field and reports a conflict when a second one tries to set it differently.

To find drift before it finds you, run a plan on a schedule with `-detailed-exitcode`. It exits 0 for no changes, 2 for changes and 1 for an error, so a job can alert on 2.

## Replace what you can, repair what you must

A server that has been patched and tuned by hand for three years cannot be rebuilt by anyone. Martin Fowler calls it a snowflake server. The cure is to build machines from a definition and replace them instead of editing them. Replacement also gives you an easy way back: start the old image again.

This works for things that hold nothing you cannot lose. A database is not one of them. So the design rule is short: **replace the stateless, change the stateful with care**, and keep them apart in your code, so that a routine replacement can never reach the data.

```size
small: One server can be edited by hand if you keep a script that rebuilds it from nothing, and you have run that script once. Put DNS and backups in code first.
medium: Declare the cloud resources, rebuild app servers from images or containers, and run a daily drift plan that posts to the team channel.
large: Treat drift as a signal about your process. Remove console write access in production, keep an audited emergency role, and count how often it is used.
```

## Where it still bites

Re-running is safe only if the declared result is right. A tool will converge on a mistake with the same patience.

Declarative code also hides order, and order returns at the edges: add the new thing before removing the old, move the data before deleting the source. No tool infers that from two snapshots.

## When to skip it

A throwaway experiment that you will delete this week does not need code. Clicking is faster and teaches you what the settings mean. The line is crossed when someone else depends on it, or when you could not recreate it on a bad night.

Next: [what a plan really does](/learn/infrastructure/what-plan-really-does).
