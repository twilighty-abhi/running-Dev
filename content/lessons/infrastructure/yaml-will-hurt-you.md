---
title: Review the YAML that reaches the cluster, not the template that makes it
summary: Choose between Helm, Kustomize, typed config and rendered manifests, and catch the errors YAML lets through.
level: operate
minutes: 10
verified: 2026-12-31
applies: Helm 4, Kubernetes 1.37
terms: [YAML, Helm, Kustomize, templating, KYAML, CUE, rendered manifests, Norway problem]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: A config lists country codes without quotes, and a parser following YAML 1.1 reads it. What does NO become?
    options: ["The string NO", "The boolean false", "Null", "A parse error"]
    answer: 1
    why: YAML 1.1 treats no, off and their variants as booleans. Quote strings that could be read as something else.
  - q: A pull request changes one line in a chart's values file. Why can that be hard to review?
    options: ["Values files are stored as binary data", "The diff shows the input and not the result", "Helm does not allow diffs of its values", "Reviewers cannot see which file changed"]
    answer: 1
    why: The review shows the input. The cluster receives the output. Render both versions and compare them.
  - q: You consume a third-party app and change three fields. Which is the lighter tool?
    options: ["Fork the chart", "An overlay that patches the rendered objects", "Write your own templating", "Edit them live with kubectl"]
    answer: 1
    why: A patch over plain objects keeps upstream intact and shows exactly what you changed. A fork must be rebased for ever.
sources:
  - title: "YAML 1.1: Boolean type"
    url: https://yaml.org/type/bool.html
    note: The words that resolve to true or false
  - title: "Kubernetes: Resource management for pods and containers"
    url: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
    note: The difference between the M and m suffixes
  - title: "Kubernetes: KYAML reference"
    url: https://kubernetes.io/docs/reference/encodings/kyaml/
    note: The strict subset with quoted strings and braces
  - title: "Kubernetes v1.37 release announcement"
    url: https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/
    note: KYAML stable, including kubectl get -o kyaml
  - title: "Google SRE Workbook: Configuration Specifics"
    url: https://sre.google/workbook/configuration-specifics/
    note: Keep config evaluation hermetic, separate config from data, and validate
  - title: "Helm: Helm 3 end of life"
    url: https://helm.sh/blog/helm-v3-end-of-life/
    note: Helm 3 security fixes end on 10 February 2027
  - title: "Argo CD: Source Hydrator"
    url: https://argo-cd.readthedocs.io/en/latest/user-guide/source-hydrator/
    note: Rendered manifests committed to Git before sync
---
Most infrastructure mistakes written in YAML are not syntax errors. The file parses, the pipeline is green, and the value means something else than you meant.

```predict
q: A file says version followed by 1.20, unquoted. What does a YAML parser hand to your program?
options: ["The string 1.20", "The number 1.2", "An error"]
answer: 1
why: It looks like a number, so it is read as one, and the trailing zero means nothing to a number. Quote versions.
```

## The traps

```yaml
version: 1.20      # the number 1.2
country: NO        # false in a YAML 1.1 parser
enabled: on        # true in 1.1, the string "on" in 1.2
id: "007"          # quoted, so it stays a string
```

YAML 1.2 narrowed booleans to true and false, but many tools still parse the older way, so do not rely on which you have. Indentation also carries meaning: a key moved two spaces still parses, in the wrong place.

Three defences, cheapest first:

1. **Quote strings** that look like numbers, booleans or dates.
2. **Validate against a schema** in CI, rejecting unknown fields. A misspelled key should fail, not be ignored.
3. **Ask for strict output.** KYAML, stable in Kubernetes 1.37, is a subset that quotes strings and uses braces. `kubectl get -o kyaml` prints it, and any YAML parser reads it.

## Templates, patches or types

| Tool | How it works | Good at | Watch |
|---|---|---|---|
| Helm | Text templates plus values, with releases | Packaging for others | Indentation in templates, sprawling values |
| Kustomize | Patches over plain objects | Readable variants of your own apps | Long patch chains are hard to trace |
| CUE, Pkl, KCL | Typed languages that emit data | Catching mistakes before render | A language to learn and hire for |
| General code, such as CDK8s | Programs that emit objects | Loops, tests, reuse | Easy to write something nobody can predict |

Google's SRE Workbook gives two rules that outlast the tools: evaluating config should not depend on the network or the clock, and what comes out should be plain data that you can check.

Helm 4 has been current since November 2025, and security fixes for Helm 3 stop on 10 February 2027.

## Render, then review

```bash
git worktree add /tmp/base origin/main
kustomize build /tmp/base/overlays/prod > /tmp/old.yaml
kustomize build overlays/prod > /tmp/new.yaml
diff -u /tmp/old.yaml /tmp/new.yaml
```

The diff shows what will change in the cluster: the label that now matches nothing, the limit that vanished. In CI, render the base branch and the pull request and post the difference.

Going one step further, the rendered manifests pattern commits the output to a branch or folder and deploys only that. Argo CD has a Source Hydrator for it. History then records exactly what ran. The cost is more files, and it does not mix with injecting secrets during rendering, which would write them to Git. See [GitOps](/learn/safe-delivery/gitops).

```size
small: Plain YAML in a folder. Two environments can be two small overlays. Do not write a chart for your own single app.
medium: Kustomize for your apps, Helm for software you install, schema validation and a rendered diff in CI.
large: A typed layer or generator that teams fill in with a few fields, rendered output committed, and policy checks against the output.
```

## Where it still bites

Valid and correct differ. A schema accepts a memory limit of `512m`, which in Kubernetes means about half a byte: a lower case `m` is thousandths, and `Mi` is what you meant. Only a render diff, a policy or a person catches meaning.

A chart you did not write can change what it renders between versions. Pin chart versions and read the rendered diff on every upgrade.

## When to ignore this lesson

A single Compose file for one server needs none of this. Quote your strings and keep it readable.
