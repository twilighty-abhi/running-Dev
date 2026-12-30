---
title: Your pipeline is production, and strangers can send it input
summary: Keep code and text from outsiders away from any job that holds something worth stealing.
level: design
minutes: 11
verified: 2026-12-31
applies: GitHub Actions on github.com (December 2026), actions/checkout v7
terms: [pull_request_target, pwn request, script injection, cache poisoning, self-hosted runner, GITHUB_TOKEN]
models: [blast-radius, chestertons-fence]
check:
  - q: A workflow step is run echo followed by the pull request title written directly as an expression inside the script. What is the risk?
    options: ["A very long title can exceed the step's size limit", "The title can corrupt the formatting of the job log", "None, because expressions are always escaped first", "Shell syntax in the title is run as part of the script"]
    answer: 3
    why: The expression is expanded into the script itself. Pass it through an environment variable and quote it, so the shell treats it as data.
  - q: A privileged workflow labels fork pull requests and never checks out their code. A colleague wants it to run the tests too, with a private registry token. What do you do?
    options: ["Keep tests on pull_request, without secrets", "Add a checkout of the pull request head to it", "Pass the token in an environment variable instead", "Require every commit from a fork to be signed"]
    answer: 0
    why: Running a fork's code in a privileged job hands it the job's secrets. Installing dependencies already runs code.
  - q: A release job restores a dependency cache that other workflows can write. Why does that matter?
    options: ["Restoring a shared cache makes releases slower", "Whatever wrote it can decide what the release runs", "Anyone on the internet can download the cache", "A large cache may be evicted before the release"]
    answer: 1
    why: A cache is input. A release should build from sources it can check, not from files a less trusted run left behind.
sources:
  - title: "GitHub documentation: Secure use reference"
    url: https://docs.github.com/en/actions/reference/security/secure-use
    note: Script injection, read-only token defaults, self-hosted and just-in-time runners
  - title: "GitHub documentation: Securely using pull_request_target"
    url: https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target
    note: What runs with elevated trust, the checkout protection and the read-only cache
  - title: "GitHub changelog: pull_request_target blocked by default December 2"
    url: https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2/
    note: Applies to public repositories unless an event policy allows it
  - title: "GitHub changelog: Read-only Actions cache for untrusted triggers"
    url: https://github.blog/changelog/2026-06-26-read-only-actions-cache-for-untrusted-triggers/
    note: June 2026 change to default-branch cache writes
  - title: "TanStack: npm supply chain compromise postmortem"
    url: https://tanstack.com/blog/npm-supply-chain-compromise-postmortem
    note: A fork pull request, a shared cache and a publish token taken from runner memory
  - title: "Nx security advisory GHSA-cxm3-wv7p-598c"
    url: https://github.com/nrwl/nx/security/advisories/GHSA-cxm3-wv7p-598c
    note: Title injection, and an old branch that still held the vulnerable workflow
---
A CI system is a service that runs programs on request. Some of those requests come from people you have never met, and the machine that serves them may hold the keys to your cluster.

So treat it as production, with one rule above the rest: **no job should have both untrusted influence and valuable reach.** Either one alone is manageable.

```predict
q: A pull request from a stranger changes no source code, only the title, which contains shell syntax. A workflow prints the title inside a run step. What can happen?
options: ["Nothing, a title is just metadata", "The pull request fails to open", "The syntax runs on the runner with the job's permissions"]
answer: 2
why: The expression is substituted into the script text before the shell starts. The Nx advisory describes exactly this in a title check.
```

## What counts as untrusted

More than fork code. Branch names, titles, issue bodies, commit messages, caches and artifacts from other runs, third-party actions, every dependency install script, and anything an [AI agent](/learn/security/agents-in-the-pipeline) reads.

## Text must stay text

```yaml github-actions title="pr-title.yml"
name: PR title
on: pull_request
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Check the title
        env:
          TITLE: ${{ github.event.pull_request.title }}
        run: |
          if [[ ! "$TITLE" =~ ^(feat|fix|docs|chore): ]]; then
            echo "Title needs a type prefix"
            exit 1
          fi
```

The value arrives as an environment variable, so the shell never parses it as code. Writing the expression straight into `run` is the mistake. The same applies to any templating step in any CI system.

## Privileged triggers

`pull_request` from a fork gets a read-only token and no secrets. `pull_request_target` runs the workflow from your default branch **with** secrets and a writable token, which is fine for labelling and fatal once it runs the fork's code. Running the tests is running the code. So is installing dependencies.

GitHub tightened this during 2026. Older advice and older workflows predate all of it:

- `actions/checkout` v7 refuses to check out fork pull request code under `pull_request_target` and `workflow_run`, unless you set `allow-unsafe-pr-checkout: true`. It does not cover code fetched with `git` or downloaded as an artifact.
- Events that people without write access can trigger now get a read-only token for the default branch's cache, unless the workflow declares a `cache-mode` that writes.
- Since 2 December, `pull_request_target` is blocked by default in **public** repositories unless an event policy allows it. Private and internal repositories and GitHub Enterprise Server are not affected.

Other systems have the same classes of problem under other names. Ask yours which runs from outsiders can see secrets or write caches.

## Three doors in one incident

On 11 May 2026, attackers published 84 malicious versions of 42 TanStack packages. A fork pull request triggered a `pull_request_target` job that built the fork's code. That wrote a poisoned entry into a cache shared with the release workflow. When a release ran on main, the code restored from the cache read the publishing identity out of the runner's memory.

No stored npm token was stolen and the publish workflow had not been edited. The [poisoned dependency story](/stories/a-poisoned-dependency) walks the walls that stop this shape.

Fixing main is also not the end. In the Nx compromise of August 2025 the vulnerable workflow had been reverted on master, and an outdated branch still carried it. Search every branch.

## Runners

A hosted runner is a fresh machine for each job. A self-hosted one is whatever the last job left behind. GitHub's documentation says they should almost never be used for public repositories, and warns about private ones too, since anyone who can open a pull request may reach them.

If you run your own, make each one serve a single job and then be destroyed, keep pull request builds and release builds in separate pools, block the cloud metadata address, and allow only the outbound destinations a build needs.

## The release path

```yaml title="release.yml"
permissions:
  contents: read        # default for every job
jobs:
  publish:
    environment: release    # needs a named approver
    permissions:
      contents: read
      id-token: write       # only this job can mint an identity
```

Build releases from a protected branch, without restoring shared caches, in a job that runs no tests or tooling beyond what the release needs. It costs minutes. The [ship it safely](/capstones/ship-it-safely) project is a place to try building one.

```size
small: Default token to read-only, no privileged triggers, no self-hosted runner on a public repository.
medium: Separate test, build and deploy jobs, environments with approval for deploy, pinned actions, and a linter for workflows in CI.
large: Organisation policies for which events and actions may run, ephemeral runner pools by trust level with egress control, and releases built by a shared workflow that teams cannot edit.
```

## Where it still bites

Permissions protect the token, not the machine. Code in a job can read the job's memory and files, so "that step does not receive the secret" is weak comfort when another step in the job does.

And an approval gate approves a commit, not the dependencies the build will fetch a minute later.

## When to skip it

A private repository with three people, hosted runners and no deploy credentials in CI has a small problem here. Do the two-line token default and the title rule, and move on until CI can change something that matters.
