---
title: A gate people bypass is worse than no gate
summary: Place each scanner where it can judge, and set blocking rules that developers will keep.
level: operate
minutes: 10
verified: 2026-12-31
terms: [SAST, DAST, SCA, secret scanning, false positive, KEV, EPSS]
models: [find-the-constraint, numbers-before-opinions]
check:
  - q: A new static rule fires on 40 of every 100 pull requests and developers dismiss most. What do you do with it?
    options: ["Make it block so people take it seriously", "Move it back to comment-only and fix or drop it", "Add a rule that each dismissal needs a manager", "Run it twice to confirm findings"]
    answer: 1
    why: A check that is usually ignored teaches people to ignore checks. Earn the right to block by measuring what people act on.
  - q: An image built clean on Monday is flagged on Friday without any change. Why?
    options: ["The scanner is broken", "Images decay in the registry", "A new advisory was published about something already inside it", "The base tag was rebuilt inside your image"]
    answer: 2
    why: The image is the same and the knowledge is not. That is why you rescan what is running, not only what you build.
  - q: Which finding should stop a release?
    options: ["Any finding with a critical score, in any package", "A medium finding in a library used only by tests", "A licence notice on a new transitive dependency", "An exploited flaw in exposed code, with a fix available"]
    answer: 3
    why: Exploitation evidence, exposure and an available fix make it urgent and actionable. A score alone does not say any of the three.
sources:
  - title: "Software Engineering at Google, chapter 20: Static Analysis"
    url: https://abseil.io/resources/swe-book/html/ch20.html
    note: Effective false positives, the under 10% criterion, analysis in code review and the not useful button
  - title: "CISA: Known Exploited Vulnerabilities catalog"
    url: https://www.cisa.gov/known-exploited-vulnerabilities
    note: Criteria for a flaw with evidence of real exploitation
  - title: "FIRST: Exploit Prediction Scoring System"
    url: https://www.first.org/epss/
    note: Daily probability that a CVE is exploited in the next 30 days
  - title: "GitHub documentation: Push protection"
    url: https://docs.github.com/en/code-security/concepts/secret-security/about-push-protection
    note: Blocking secrets before they arrive, and what a bypass records
  - title: "Trivy advisory GHSA-69fq-xp46-6x23"
    url: https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23
    note: A scanner and its action were themselves compromised in March 2026
---
Scanners are cheap to switch on and expensive to live with. Turn five of them to "fail the build" and within a month the team has a shared habit of adding an ignore line, and nobody reads any of it.

The goal is a small number of checks that are right often enough for people to obey them, and a queue with an owner for the rest.

```predict
q: Google's code analysis team asks one thing of a check before it goes in front of developers. What is the bar for findings that lead to no action?
options: ["Under 50 percent", "Under 10 percent", "Exactly zero"]
answer: 1
why: Developers should feel it is pointing at a real issue at least nine times in ten. Note who decides what counts, which is the developer and not the tool's author.
```

## The developer decides what is false

Google's term is the **effective false positive**: a finding after which the developer did nothing positive. It does not matter that the tool was technically right. A correct warning nobody understands, or nobody thinks worth fixing, has the same effect as a wrong one.

Their analysis tool shows findings during code review, when the author is already changing the code, and offers a "Not useful" button on each. Analyzers that collect too many of those get fixed or switched off. You can copy that with a label and a monthly look at it.

## Where each one belongs

Put a check at the earliest point where it is fast enough, accurate enough and has the context to judge.

| Check | What it reads | Where it runs | Blocks? |
| --- | --- | --- | --- |
| Secret scanning | The diff | Before the push, on the server | Yes, for known key formats |
| SAST (static analysis) | Your source | Pull request, changed lines | Only precise rules |
| SCA (dependency analysis) | Lockfiles | Pull request, then continuously | New, exploited or reachable |
| Infrastructure code | Terraform, manifests | Pull request, against the plan | A short "never" list |
| Image scanning | Image layers | After build, then in the registry | At deploy, with expiring exceptions |
| DAST (testing the running app) | Behaviour | Staging, nightly | Rarely |

Block secrets earliest, because a secret that reaches the server has leaked. Server-side push protection refuses the push. People can bypass it with a reason, and the bypass is logged and reported, which is the shape a good gate has: firm, with a visible way round.

## Ranking a long list

A severity score describes the flaw in the abstract. It does not know your system. Sort by these instead:

1. **Is it being exploited?** CISA's KEV catalogue lists flaws with reliable evidence of it.
2. **How likely soon?** EPSS publishes a daily probability that each CVE is exploited in the next 30 days.
3. **Is the code reachable and exposed?** A parser flaw in a library you use only at build time waits.
4. **What can it reach if it is used?** The service holding payments goes first.
5. **Is there a fix?** Without one, the decision is mitigate or accept, not upgrade.

The arithmetic shows why. Suppose 200 findings at 15 minutes of triage each. That is 50 hours. If filtering on the first three leaves 12, it is 3 hours, and those 3 hours get done. The choice in [412 findings the day before a release](/incidents/the-scanner-says-412) is this sum under pressure.

## A gate people keep

- Fail the build only on **new** findings. Put the backlog in a queue with an owner.
- Start every rule as a comment. Promote it to blocking after you have watched what people do with it.
- Every exception has a reason, an owner and an expiry date, in a file that is reviewed.
- When the scanner itself is down, decide in advance whether releases stop.

```yaml title="exceptions.yaml"
# Exceptions live in the repository and expire.
- id: CVE-2026-00000        # placeholder
  reason: "Only reachable through an admin command we do not ship"
  owner: payments-team
  expires: 2027-03-01
```

## The scanner is a guest with your keys

A scanner is third-party code running in your pipeline. In March 2026 an attacker with stolen credentials published a malicious Trivy release and moved 76 of 77 version tags of its GitHub Action to code that collected secrets. Pin scanners like any other dependency, run them in a job that holds no credentials, and give them read access to what they scan.

```size
small: Secret push protection, automated dependency updates and one image scan that reports. No blocking beyond secrets.
medium: Block new exploited or fixable critical findings, comment on static rules in review, and hold a short weekly triage with a named person.
large: Scan what is deployed against new advisories, route findings to owning teams automatically, measure the action rate per rule and retire the losers.
```

## Where it still bites

Reachability tools guess. A function called by reflection looks unused. Treat "not reachable" as lower priority, not as safe.

And scanners find known kinds of problem. A missing permission check in your own code has no signature. Review and tests have to carry that.

## When to ignore this

If a customer contract or a standard says no release with open critical findings, you follow the contract. Then negotiate the wording, because a written exception process with expiry dates usually satisfies an auditor and keeps the team honest.
