---
title: Arrange repositories by who changes what, and how often
summary: Copy a layout for application, infrastructure and deployment config, decide on one repository or several, and make ownership enforceable.
level: design
minutes: 11
verified: 2026-12-31
terms: [monorepo, polyrepo, app repo, config repo, CODEOWNERS, promotion, project structure]
models: [smallest-version, blast-radius]
check:
  - q: CI builds an image and then commits the new tag to the same repository that triggers the build. What can go wrong?
    options: ["The registry deletes the older image", "The commit triggers another build", "Git rejects a tag made by a machine", "Nothing, the two never interact"]
    answer: 1
    why: It loops unless you filter it, and the build system can now edit the deployed state. A separate config repository or a strict path filter avoids both.
  - q: A two-person team has one service and one environment. Which layout fits?
    options: ["App, config, modules and live repositories", "One repository with app, infra and a deploy folder", "A branch for each concern", "One repository per resource"]
    answer: 1
    why: Splits pay for themselves when different people or permissions are involved. Here one pull request can change code and its infrastructure together.
  - q: How should a change move from staging to production in a config repository?
    options: ["Merge the staging branch into production", "Copy the image digest from the staging folder to the production folder", "Rebuild the image with production settings", "Edit the running cluster"]
    answer: 1
    why: Folders on one branch make promotion a small reviewable diff, and the artifact is the one already tested.
sources:
  - title: "Argo CD: Best practices"
    url: https://argo-cd.readthedocs.io/en/stable/user-guide/best_practices/
    note: Why to separate config from source code, and pinning remote bases
  - title: "Google Cloud: Best practices for root modules"
    url: https://docs.cloud.google.com/docs/terraform/best-practices/root-modules
    note: A directory per application and per environment, with owners files
  - title: "GitHub Docs: About code owners"
    url: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners
    note: CODEOWNERS syntax and requiring owner review
  - title: "Kostis Kapelonis: Stop using branches for deploying to different environments"
    url: https://octopus.com/blog/stop-using-branches-deploying-different-gitops-environments
    note: Why folders per environment beat branches per environment
---
There is no correct repository layout. There are layouts where the question "what do I change, and who must agree?" has an obvious answer, and layouts where it does not. Start with one repository and split along permissions, not along fashion.

```predict
q: A developer wants to add a queue to their service and use it in the same release. Which layout makes that one pull request?
options: ["App and infrastructure in separate repositories", "Service code and its infrastructure in one repository", "A repository per environment"]
answer: 1
why: One change, one review. Separate repositories turn it into two pull requests and an ordering rule.
```

## Stage one: one repository

```text
tiffin/
  app/                    source and tests
    Dockerfile
  deploy/
    compose.yaml          or k8s/ with base and overlays
  infra/
    modules/
    envs/
      prod/
  .github/
    workflows/            app.yml  infra.yml
    CODEOWNERS
  docs/
    runbook.md
    decisions/            short records of why
  README.md               how to run, deploy, roll back
```

This is right for one team, up to a handful of services. Pipelines filter by path, so a change under `app/` does not plan infrastructure. The README answers three questions: how do I run it, how does it ship, how do I undo that.

## Stage two: split where permissions differ

```text
tiffin-orders/            one per service: code, tests, Dockerfile, base manifests
tiffin-config/            what is deployed
  envs/
    staging/orders/       image digest, replicas, settings
    prod/orders/
tiffin-infra/             cloud resources
  envs/prod/{network,data,apps}/
  envs/staging/{network,data,apps}/
tiffin-modules/           optional, only when modules need releases
```

Why each line exists:

- **App apart from config.** Argo CD's guidance gives the reasons: change a manifest without a build, a clearer audit history, one deployment spanning several app repositories, different write access, and no loop where a pipeline commits to the repository that triggered it.
- **Infrastructure apart from config.** It changes at another pace and needs far stronger credentials.
- **Modules apart, later.** Only when several repositories consume them and need to choose versions.

A service keeps the parts that describe it, such as its ports and probes. The config repository keeps what differs by environment.

## One repository or many

| | One repository | Many |
|---|---|---|
| Change across services | One pull request | Several, in order |
| Finding who uses a thing | Search | Ask around |
| Permissions | By path, with owners | By repository, stronger |
| CI | Needs path filters and caching | Simple each, duplicated |

A large monorepo works when someone invests in its build tooling. Many repositories work when someone keeps templates and pipelines in step. Both fail when nobody does that job. Pick the one whose maintenance you will do.

## Folders for environments, not branches

A branch per environment looks natural and turns promotion into a merge, which carries every other difference with it. Keep one branch and a folder per environment. Promotion copies one digest, and `diff` shows how two environments differ.

## Make ownership real

```text title=".github/CODEOWNERS"
*                          @tiffin/engineering
/infra/                    @tiffin/platform
/infra/envs/prod/data/     @tiffin/platform @tiffin/dba
/.github/                  @tiffin/platform
```

The last matching line wins. The file only requests reviews until branch protection requires approval from code owners, so turn that on. Protect the workflow folder too: whoever edits a pipeline edits what it can do.

Also pin anything referenced from elsewhere. A module or a Kustomize base that points at a moving branch changes meaning without a commit of yours.

```size
small: One repository, the stage one tree, main protected. Add the folders when you need them, not before.
medium: A repository per service, one for config and one for infrastructure, a shared pipeline template and CODEOWNERS required on production paths.
large: Repositories created from a maintained template, config split by team or cluster, ownership generated from a service catalogue, and a way to push pipeline changes to every repository.
```

## Where it still bites

Splits create version questions. Which config goes with which code? Put the Git commit in the image labels so that a running digest leads back to source.

A layout cannot fix unclear ownership. If nobody knows whose the shared Terraform is, a new folder will not tell you.

## When to ignore this lesson

A working layout that your team navigates without asking is good enough, whatever it looks like. Reorganising costs open pull requests, history and habits. Move when a real problem, such as permissions or slow pipelines, asks for it.
