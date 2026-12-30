---
title: A plan on a pull request runs that pull request's code
summary: Build an infrastructure pipeline with a weak identity for planning, a strong one for applying, and a drift check that somebody reads.
level: design
minutes: 11
verified: 2026-12-31
applies: GitHub Actions, OpenTofu 1.13, Terraform 1.17
terms: [CI, pipeline, OIDC, saved plan, drift detection, Atlantis, apply]
models: [blast-radius, follow-one-request]
check:
  - q: Your pipeline runs plan automatically on pull requests with the same role that applies. Applies need approval. What can a malicious pull request do?
    options: ["Nothing until someone approves", "Run code with that role's permissions during plan", "Only change the plan's text", "Only read the diff"]
    answer: 1
    why: External data sources and malicious providers execute during plan. Approval on apply comes too late.
  - q: A saved plan file is uploaded as a build artifact. What should you assume about it?
    options: ["It is encrypted by default", "It may contain secrets in cleartext", "It contains resource names only", "It expires on apply"]
    answer: 1
    why: The plan holds configuration, variable values and planned values, including sensitive ones. Restrict it and delete it quickly, or encrypt it.
  - q: A nightly drift job reports the same difference for three weeks. What is the problem?
    options: ["The job runs too often", "Nobody owns the result", "Plans cannot detect drift", "The state is locked"]
    answer: 1
    why: A check whose findings have no owner and no deadline is noise. Revert it, adopt it or ignore the field on purpose.
sources:
  - title: "Atlantis: Security"
    url: https://www.runatlantis.io/docs/security
    note: Code execution during plan through providers and external data sources
  - title: "GitHub Docs: OpenID Connect reference"
    url: https://docs.github.com/en/actions/reference/security/oidc
    note: Subject claims for pull requests and environments, and the immutable subject format
  - title: "GitHub Docs: Deployments and environments"
    url: https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
    note: Required reviewers, preventing self-review and which plans include them
  - title: "Terraform: plan command"
    url: https://developer.hashicorp.com/terraform/cli/commands/plan
    note: Saved plans, cleartext values and detailed exit codes
  - title: "HashiCorp: HCSEC-2026-64"
    url: https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-17-2026/78844
    note: HCP Terraform suspended on 9 December 2026 and restored on 15 December
---
It is tempting to think that plan is read-only and apply is the dangerous step. Plan loads providers and runs data sources, and both can execute code. A pipeline that plans whatever arrives in a pull request, with cloud credentials in the environment, will run a stranger's program if the stranger can open a pull request.

```predict
q: Which of these lets a pull request run a command during plan, with no apply at all?
options: ["An external data source", "A local-exec provisioner", "An output block"]
answer: 0
why: An external data source runs a program to fetch its values, during plan. A provisioner runs only at apply.
```

## Two identities

Plan with a role that can read. Apply with a role that can write, and let only a protected environment assume it. Neither should be a stored access key: the job trades a short-lived OIDC token for cloud credentials.

```yaml github-actions title=".github/workflows/prod-apps.yml"
name: prod-apps
on:
  pull_request: { paths: ["envs/prod/apps/**", "modules/**"] }
  push: { branches: [main], paths: ["envs/prod/apps/**", "modules/**"] }
permissions: { contents: read, id-token: write }
concurrency: { group: prod-apps, cancel-in-progress: false }
defaults: { run: { working-directory: envs/prod/apps } }
jobs:
  plan:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: opentofu/setup-opentofu@a1320f892987e89d278cc92dc5adc984fb93aca4 # v2.0.2
        with: { tofu_version: 1.13.14 }
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with: { role-to-assume: "arn:aws:iam::111122223333:role/apps-plan", aws-region: ap-south-1 }
      - run: tofu init -input=false
      - run: tofu plan -input=false -lock=false -out=tfplan
      - if: github.event_name == 'push'
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with: { name: tfplan, path: envs/prod/apps/tfplan, retention-days: 1 }
  apply:
    if: github.event_name == 'push'
    needs: plan
    environment: production
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: opentofu/setup-opentofu@a1320f892987e89d278cc92dc5adc984fb93aca4 # v2.0.2
        with: { tofu_version: 1.13.14 }
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with: { role-to-assume: "arn:aws:iam::111122223333:role/apps-apply", aws-region: ap-south-1 }
      - uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2
        with: { name: tfplan, path: envs/prod/apps }
      - run: tofu init -input=false
      - run: tofu apply -input=false tfplan
```

The reviewer of the `production` environment reads the plan from the `plan` job, and that exact plan is applied. If state moved in between, the apply is refused as stale. Turn on "prevent self-reviews". On GitHub Free, Pro and Team, required reviewers work only in public repositories, so check your plan before relying on this.

The trust policy is where the split is enforced. The apply role accepts only the subject ending `:environment:production`. The plan role accepts `:pull_request` and the main branch. Repositories created after 15 July 2026 put owner and repository IDs into the subject, so copy the format yours really sends.

## Close the other doors

- Never plan pull requests from forks with credentials, and never check out pull request code in a `pull_request_target` job.
- The saved plan can hold secrets in cleartext. Keep it for a day, or use OpenTofu's plan encryption.
- Restrict which providers may be installed, and review changes to the lock file.
- Treat the read role as sensitive too: it may be able to read state.

## Drift, on a schedule

```bash
tofu plan -input=false -lock=false -detailed-exitcode >plan.txt 2>&1
case $? in
  0) echo "no drift" ;;
  2) echo "DRIFT: see plan.txt"; exit 1 ;;
  *) echo "plan failed"; exit 1 ;;
esac
```

A failing job needs a named owner and a few days to act: revert, adopt or ignore the field.

## Apply before or after merge

Tools such as Atlantis apply from the pull request and merge afterwards, so main holds only what worked. The workflow above merges first, which is simpler, and means main can briefly hold code that failed to apply. Pick one and say so in the README.

```size
small: One person applies from a laptop with remote state. Add CI that runs fmt, validate and a plan with read access.
medium: The workflow above, one job per state, filtered by path, with a daily drift run.
large: A runner service or a controller that orders dependent states, policy on the plan, and separate runners for production.
```

## Where it still bites

Your runner is now able to destroy everything. It can also be unavailable: HashiCorp suspended HCP Terraform from 9 to 15 December 2026 after detecting unauthorised access. Keep a written way to apply an urgent fix without your runner, with a named role and two people, and try it once.

## When to skip the pipeline

For one person with one small state, a pipeline mostly adds places for credentials to leak. Remote state, locking and careful local applies are enough until a second person needs to change things.
