---
title: A version range is a request for code that does not exist yet
summary: Decide what to lock, how long to wait for new releases and how updates still reach you.
level: operate
minutes: 10
verified: 2026-12-31
applies: npm 12, pnpm 11, GitHub Actions lockfiles (generally available October 2026)
terms: [lockfile, cooldown, minimum release age, install script, dependency confusion, typosquatting]
models: [blast-radius, one-way-door]
check:
  - q: Your pipeline runs npm install, and package.json allows any 1.x of a library. A malicious 1.9.1 is published. What happens on the next build?
    options: ["It may take the new version with no change on your side", "It keeps the version it installed the first time", "It stops with an integrity hash mismatch error", "It waits for someone to approve the new version"]
    answer: 0
    why: A frozen install from a committed lockfile takes exactly what was reviewed. A resolving install takes what the registry offers today.
  - q: A seven day cooldown is in place and a serious flaw is fixed today in a library you expose. What should happen?
    options: ["Wait the seven days, the rule is the rule", "Use a named exception that lets this fix through after a look at it", "Turn the cooldown off for good", "Copy the fix in by hand and say nothing"]
    answer: 1
    why: A cooldown trades freshness for safety by default. Without a fast path it delays the one update that should not wait.
  - q: You pin an action to a full commit SHA. What is still not fixed?
    options: ["The tag can move your pin", "The action's source at that commit", "What that action itself downloads or calls when it runs", "The workflow file"]
    answer: 2
    why: A SHA freezes that repository's content. A script it fetches from elsewhere can change under you, which is why a lockfile that covers dependencies of actions helps.
sources:
  - title: "GitHub changelog: npm install-time security (npm 12)"
    url: https://github.blog/changelog/2026-07-08-npm-install-time-security-and-gat-bypass2fa-deprecation/
    note: Lifecycle scripts, git dependencies and remote URLs are opt in from npm 12
  - title: "npm documentation: npm approve-scripts"
    url: https://docs.npmjs.com/cli/v12/commands/npm-approve-scripts
    note: The pending flag only lists; approving writes the list to package.json
  - title: "npm documentation: npm ci"
    url: https://docs.npmjs.com/cli/v12/commands/npm-ci
    note: Frozen installs that fail when the lockfile and manifest differ
  - title: "npm documentation: config, min-release-age"
    url: https://docs.npmjs.com/cli/v12/using-npm/config
    note: Minimum age for versions, off unless set, with an exclude list
  - title: "pnpm 11.0 release notes"
    url: https://pnpm.io/blog/releases/11.0
    note: One day minimum release age by default and failing on unapproved build scripts
  - title: "Dependabot options reference: cooldown"
    url: https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference
    note: Default three day cooldown for version updates, not for security updates
  - title: "GitHub changelog: Workflow lockfiles are generally available"
    url: https://github.blog/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/
    note: actions.lock, transitive dependencies and Dependabot updates
  - title: "PyTorch: Compromised nightly dependency chain, December 2022"
    url: https://pytorch.org/blog/compromised-nightly-dependency/
    note: A public package with the same name as a private one took precedence
  - title: "LiteLLM: Security update, March 2026"
    url: https://docs.litellm.ai/blog/security-update-march-2026
    note: Two malicious versions on PyPI for about 40 minutes
  - title: "TanStack: npm supply chain compromise postmortem"
    url: https://tanstack.com/blog/npm-supply-chain-compromise-postmortem
    note: Malicious versions reported within 20 to 26 minutes
  - title: "CISA: Supply chain compromise impacts Axios"
    url: https://www.cisa.gov/news-events/alerts/2026/04/20/supply-chain-compromise-impacts-axios-node-package-manager
    note: The advice to set a seven day minimum release age
  - title: "Russ Cox: Timeline of the xz open source attack"
    url: https://research.swtch.com/xz-timeline
    note: Two years of contributions before the backdoor
---
`"^4.1.0"` means "whatever someone publishes next, as long as they call it 4". Most days that is convenient. On the day a maintainer's account is taken over, it is an open door to every build you run.

Lock what you run, delay what is new, and keep updates arriving through a change you can read.

```predict
q: A package you depend on indirectly is published with a malicious install script. You use a current npm release with default settings and commit your lockfile. When does the script run on your CI?
options: ["Only after the lockfile moves to it and its script is allowed", "As soon as the registry accepts the new version", "On the next build, whatever the lockfile says"]
answer: 0
why: A frozen install takes the locked version, and npm 12 does not run dependency lifecycle scripts unless they are approved. It takes two changes, both visible in a diff.
```

## Four controls

**A lockfile, installed frozen.** Commit it. In CI use `npm ci`, or your tool's equivalent that fails when the lockfile and manifest disagree. The lockfile records exact versions and integrity hashes, so the registry cannot swap the bytes.

**One source for each name.** Point builds at a single proxy registry, and give internal packages a scope or namespace you own publicly. In December 2022, PyTorch nightly builds on Linux installed a `torchtriton` package from PyPI instead of their own, because the public index took precedence. That is **dependency confusion**. In Python, do not merge a private index in with `--extra-index-url`.

**No code at install time by default.** An install script runs with the credentials of whoever installs. Allow the few that need it, by name.

**A cooldown.** Do not take a version published an hour ago. Many malicious releases are found and pulled quickly: LiteLLM's two bad versions of March 2026 were on PyPI for about 40 minutes, and TanStack's were reported within about half an hour.

## What changed in 2026

Older tutorials describe defaults that are gone.

| Tool | Default now |
| --- | --- |
| npm 12 | Dependency lifecycle scripts, git dependencies and remote tarball URLs are off unless allowed |
| pnpm 11 | New versions wait 1 day; unapproved build scripts fail the install |
| Dependabot | Version updates wait 3 days; security updates do not wait |

npm itself has no cooldown unless you set one.

```yaml title=".npmrc"
# Seven days. CISA's advice after the axios compromise of March 2026.
min-release-age=7
# npm 12 already blocks unapproved scripts; record the approvals in package.json
```

List the scripts waiting for approval with `npm approve-scripts --allow-scripts-pending`, approve the ones you trust with `npm approve-scripts <package>`, and commit the list it writes to `package.json`.

## The arithmetic of waiting

Suppose bad releases are usually pulled within hours, and you merge dependency updates weekly. A 3 day cooldown then costs you 3 days on a normal fix and removes nearly the whole window of a fast-moving worm. A flaw being exploited against you is the opposite case: every day of delay is exposure. So the rule needs an exception, with a name on it.

A cooldown does nothing against an attacker who waits. The xz backdoor was built by a maintainer who earned trust over two years.

## Actions and images are dependencies too

A tag on a third-party action is a pointer its owner, or their thief, can move. GitHub's strongest option since October 2026 is a **workflow lockfile**: `gh actions-lock` writes `.github/workflows/actions.lock` with the exact commit of each action and the actions they depend on, and Dependabot updates it. Where you cannot use it, pin the full commit SHA:

```yaml title="ci.yml"
steps:
  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
```

Container images work the same way. Deploy by [digest](/learn/safe-delivery/build-once), and pin base images with a bot proposing new digests, as in [the Dockerfile lesson](/learn/linux/dockerfiles-for-production).

```size
small: Commit the lockfile, use the frozen install, leave install scripts off, and let a bot open update pull requests.
medium: Add a cooldown with an exception path, pin actions and base images, and scope internal package names.
large: A proxy registry that enforces age and can block or purge a version for everyone at once, with a report of who installed it.
```

## Where it still bites

Locking proves you run what you locked. It says nothing about whether that was safe, and a review of a lockfile diff with 400 changed lines is not a review.

A proxy cache keeps a malicious version after the public registry removes it. Know how to purge it before you need to.

Stale pins rot. Pinning without automated updates swaps a sudden risk for a slow, certain one.

## When to skip it

A throwaway script on your laptop can take the latest of everything. The line is the first time the code runs somewhere that holds a credential, which includes your laptop more often than you think.
