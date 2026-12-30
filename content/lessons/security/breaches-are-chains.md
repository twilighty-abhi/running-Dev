---
title: Breaches are chains, so cut one link you can rely on
summary: Model your delivery pipeline as a chain of trust and decide which links to break first.
level: design
minutes: 10
verified: 2026-12-31
terms: [attack chain, threat model, lateral movement, trust boundary, blast radius]
models: [blast-radius, follow-one-request]
check:
  - q: A scanner action in your build reads nothing secret by design. The job it runs in also holds the deploy key. What can a compromised release of the scanner reach?
    options: ["Only the files it was asked to scan", "Everything the job can reach, including the deploy key", "Nothing, because actions run in separate sandboxes", "Only secrets named in its inputs"]
    answer: 1
    why: Steps in one job share a machine. What a step was meant to read and what it can read are different things.
  - q: You can fund one fix this week. Which cuts the most chains?
    options: ["A second scanner on every pull request", "A yearly penetration test of the web app", "No job that runs outside code also holds credentials worth stealing", "A longer password policy"]
    answer: 2
    why: Most pipeline attacks need untrusted influence and valuable reach in the same place. Separating them breaks the chain whatever the first step was.
  - q: After a dependency was compromised, a team rotated the token it was sure had leaked. Why is that not enough?
    options: ["A rotated token keeps working until the next day", "Rotation only counts after the package is deleted", "The package registry has to rotate it for them", "Other credentials in the same place may have been taken too"]
    answer: 3
    why: Code that runs in a job can read everything the job holds. Treat all of it as taken, not only the one you noticed.
sources:
  - title: "Unit 42: GitHub Actions supply chain attack on tj-actions/changed-files"
    url: https://unit42.paloaltonetworks.com/github-actions-supply-chain-attack/
    note: The four-hop chain from November 2024 to March 2025, and its first target
  - title: "CISA: Supply chain compromise of tj-actions/changed-files and reviewdog/action-setup"
    url: https://www.cisa.gov/news-events/alerts/2025/03/18/supply-chain-compromise-third-party-tj-actionschanged-files-cve-2025-30066-and-reviewdogaction
    note: Exposure windows, what could leak and the advice to rotate
  - title: "OWASP: Threat Modeling Cheat Sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html
    note: The four questions, and STRIDE as one prompt list
  - title: "OWASP: Top 10 CI/CD Security Risks"
    url: https://owasp.org/www-project-top-10-ci-cd-security-risks/
    note: A checklist of the usual weak links in a pipeline
---
A serious breach is rarely one clever hole. It is a run of ordinary things: a token left in a workflow, a job that trusted a stranger, a tag that could be moved, a log that anyone could read. Each looked acceptable on the day.

That is bad news for prevention and good news for defence. You do not have to close everything. You have to make sure the chain cannot reach the end.

```predict
q: In March 2025 a popular GitHub Action used by more than 23,000 repositories was changed to print secrets into build logs. Where did the access to change it come from?
options: ["A flaw in GitHub itself", "A guessed password on the maintainer's account", "A chain that began months earlier in a different project"]
answer: 2
why: Unit 42 traced it back through a second action to a workflow in a third project, where a maintainer's token was first taken in December 2024.
```

## Four hops

Unit 42's account of `tj-actions/changed-files` reads like this, in order:

1. In November 2024, a maintainer of SpotBugs, a Java analysis tool, put a personal access token into a workflow to get round a CI problem.
2. In December, a pull request from a stranger abused that workflow, which ran with access to secrets, and took the token.
3. In March 2025, access that grew out of that token was used to move the `v1` tag of `reviewdog/action-setup` to malicious code.
4. Days later `tj-actions/changed-files` was changed too, and pipelines that ran it wrote their secrets into their own logs.

Unit 42 found that the first target of the last step appears to have been one Coinbase repository, and that the attacker did not get Coinbase's secrets there. The thousands of others were hit on the way.

Look at what each link assumed. A temporary token would stay temporary. A pull request is only text. A tag points where it pointed yesterday. A log is only a log. None of those is a vulnerability with a number.

## Draw your own chain

Threat modelling sounds like a workshop with a consultant. It is four questions, which OWASP puts as: what are we working on, what can go wrong, what will we do about it, and did we do a good enough job.

For a pipeline, do it on one page. List every place that runs code. Beside each, write two things: **who can influence what runs there**, and **what it can reach**.

For Tiffin it looks like this:

| Place that runs code | Who can influence it | What it can reach |
| --- | --- | --- |
| Pull request tests | Anyone who can open a PR, every dependency | Should be nothing |
| Build on main | Reviewers, every dependency and action | Registry push |
| Deploy job | Whoever can merge or approve | The production cluster |
| A developer's laptop | Every tool and extension on it | Source, cloud session, chat |

The rows to fix first are the ones with a long list in the middle column and anything at all in the last. An arrow from one row to another, such as a shared cache or a token that can push to main, is a link in somebody's future chain.

If you want prompts for the second question, STRIDE (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege) is a serviceable list. Do not turn it into a form to fill in.

## Which link to cut

Prefer links that stay cut without anyone remembering:

- **Remove the thing to steal.** No stored cloud key means none to leak. [OIDC federation](/learn/security/no-stored-keys) does this.
- **Separate influence from reach.** Code you did not write runs where [there is nothing to take](/learn/security/your-pipeline-is-production).
- **Refer to content, not names.** [Pin to a commit or a digest](/learn/security/pinning-and-lockfiles), so a moved tag changes nothing.
- **Shrink what a stolen credential can do.** [Narrow roles](/learn/security/iam-that-survives-a-leak) and short lives.
- **Notice.** [Something should page](/learn/security/runtime-detection) when a build talks to an address it has never used.

Aim to cut any realistic chain in two places. One control will be misconfigured on the day.

```size
small: One hour, one page. Turn on MFA, take secrets out of the repository, and give pull request jobs none.
medium: Redo the page when a boundary changes, such as a new runner, registry or vendor with access. Give each risk an owner or an expiry date for accepting it.
large: Model each paved road once and let teams inherit it. Keep a graph of which identities can assume or modify which, because the chains you miss run through other teams.
```

## Where it still bites

The page shows what you know about. Chains often run through something nobody drew: a support vendor, a personal browser profile, an old branch that still holds a workflow you fixed on main.

Controls also share parts. If the reviewer, the deploy approval and the break-glass account all sit behind one sign-on, that is one link wearing three hats. Ask of each pair of controls whether one stolen thing defeats both.

## When to skip it

A static site with no user data and a single maintainer does not need a model. Turn on MFA, pin the few actions it uses, and spend the hour elsewhere. Start drawing when a pipeline can change something that other people depend on.

The same idea applies to the worst day. [Rotate everything](/learn/security/rotate-everything) is what you do when a chain has already run.
