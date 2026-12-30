---
title: Cut state where a mistake should stop
summary: Decide how many states you need, where the lines go, how values cross them, and when one state is the right answer.
level: design
minutes: 9
verified: 2026-12-31
terms: [blast radius, layers, terralith, remote state, root module]
models: [blast-radius, one-way-door]
check:
  - q: One state holds the VPC, the production database and the app's containers. You deploy app changes ten times a day. What is the main risk?
    options: ["Plans run out of memory", "Every routine app change can touch the database", "The provider limits a state to one deploy a day", "Outputs stop working"]
    answer: 1
    why: A plan can only destroy what is in its state. Putting data and daily changes together exposes the data ten times a day.
  - q: A team splits into 40 tiny states, and one change now needs six applies in a fixed order. What went wrong?
    options: ["They separated things that change together", "They forgot to use CLI workspaces", "States must never depend on each other", "Forty is above the limit of the tool"]
    answer: 0
    why: A boundary should separate things that change apart. Things that always change together belong in one state.
  - q: An app state needs the database address from the data state. Which way exposes the least?
    options: ["Read the whole data state with terraform_remote_state", "Copy the address into the app code by hand", "Have the data side publish it to a parameter store", "Merge the two states"]
    answer: 2
    why: A published value is a small interface with its own permissions. Reading remote state needs read access to the whole state, secrets included.
sources:
  - title: "Google Cloud: Best practices for root modules"
    url: https://docs.cloud.google.com/docs/terraform/best-practices/root-modules
    note: Under 100 resources per state, ideally a few dozen, and directories per application and environment
  - title: "AWS CDK: Best practices"
    url: https://docs.aws.amazon.com/cdk/v2/guide/best-practices.html
    note: Keep stateful resources in their own stack with termination protection
  - title: "Terraform: Workspaces"
    url: https://developer.hashicorp.com/terraform/cli/workspaces
    note: Separate configurations for system boundaries, and ways to pass data between them
  - title: "Terraform: The terraform_remote_state data source"
    url: https://developer.hashicorp.com/terraform/language/state/remote-state-data
    note: Reading outputs this way needs access to the whole state snapshot
---
One state for everything is simple until the day a plan for a small app change proposes to replace the database. A state is the boundary of what one command can destroy. That makes splitting it a safety decision first and a speed decision second.

```predict
q: A state holds 600 resources, and refreshing each takes about half a second with 10 running at once. Roughly how long does the refresh take before any change is shown?
options: ["About 3 seconds", "About 30 seconds", "About 5 minutes"]
answer: 1
why: 600 x 0.5 s is 300 seconds of work, spread 10 at a time, so about 30 seconds. Every plan pays it, including a one-line change.
```

## Three reasons to draw a line

1. **Cost of a mistake.** Databases, queues, buckets and DNS zones apart from things you can recreate.
2. **Rate of change.** The network changes monthly, the app daily.
3. **Owner and permission.** If two teams apply it, or one credential should not reach it, it is two states.

Environments are always separate. Regions usually are.

Google's guidance for Terraform is a useful ceiling: no more than 100 resources in a state, ideally a few dozen, because every one is refreshed on every run.

## A layout that holds up

```scene
caption: Each layer has its own state and its own lock. Values flow upwards only.
nodes:
  app: { k: server, at: [7, 0.5], n: apps, sub: daily }
  data: { k: db, at: [7, 7], n: data, sub: weekly }
  net: { k: area, at: [7, 12], n: network, size: [8, 3] }
  iam: { k: key, at: [1.5, 7], n: identity, sub: rarely }
links: [[net, data, dash], [data, app, dash], [iam, app, idle]]
```

```text
envs/prod/
  network/   VPC, subnets, DNS zone        state: prod/network
  data/      database, buckets, queues     state: prod/data
  apps/      services, load balancer       state: prod/apps
```

Dependencies point one way: apps read from data, data reads from network. If two states need each other, the line is in the wrong place.

A routine app deploy now cannot replace the database, because the database is not in the file it works from.

## Passing values across

| Way | Coupling | What the reader can see |
|---|---|---|
| `terraform_remote_state` | Tight | The whole other state, secrets included |
| Data source by tag or name | Medium | What the cloud API shows |
| Published parameter or DNS name | Loose | One value |

Google's page suggests remote state, and it works well inside one team. Across teams, publish. A parameter such as `/tiffin/prod/db/host` is a contract you can version and permission.

## The price of splitting

Each new state is another backend key, another pipeline and another place to forget. Building an environment from nothing now needs an order: network, data, apps. Write that order down in the repository and run it once in an empty account.

A sum helps. With 3 environments and 3 layers you run 9 states. Cut into 8 layers and you run 24. The second one needs tooling such as a wrapper or an orchestrator to stay bearable.

## How not to cut

- By resource type (`iam/`, `security-groups/`, `buckets/`). One feature then touches five states.
- One state per resource. All ordering moves into people's heads.
- With CLI workspaces between layers. They share one backend and one configuration.

Moving resources between states later is real work: `removed` in one, `import` in the other. See [refactoring](/learn/infrastructure/refactor-without-destroying). Cut early for data, and late for everything else.

```size
small: One state per environment is fine up to a few dozen resources. Protect the database with deletion protection instead of another state.
medium: Three layers per environment, network, data and apps. This is the best trade most teams ever make.
large: A state per team per layer, with published values between them and a tool that runs them in dependency order. Watch for states that always change together and merge them.
```

## Where it still bites

A split does not limit a credential. If the pipeline that applies `apps` holds administrator rights, a bad provider or a bad script in that run can still delete the database. Give each layer a role that can touch only its own resources. That is what turns a tidy layout into a wall.

## When to ignore this and keep one state

One person, one product, twenty resources: one state, applied from one place, with locking and versioning. Split when a plan frightens you, when it is slow enough that people skip it, or when a second team needs to apply.
