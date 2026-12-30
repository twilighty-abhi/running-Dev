---
title: Hide the decisions from developers, and leave the facts in view
summary: Choose an abstraction level by who debugs it at night, and know what Score, Crossplane, kro, KubeVela and Kratix each take off your hands.
level: expert
minutes: 10
verified: 2026-12-31
applies: Score v1b1, Crossplane 2, kro 0.11, KubeVela 1.12
terms: [abstraction, leaky abstraction, Score, Crossplane, kro, KubeVela, Kratix, workload specification]
models: [count-the-pagers, static-stability]
check:
  - q: A developer on call sees "resource not ready" from your platform API and nothing else. What has gone wrong?
    options: ["The developer lacks training", "The abstraction hid the facts needed to debug it", "The API should be removed", "The alert is too sensitive"]
    answer: 1
    why: Hiding choices is fine. Hiding the failing object, its events and its owner leaves the user with no next step.
  - q: What does Score give you by itself?
    options: ["A running control plane in your cluster", "A format for describing a workload and its needs", "A developer portal with a service catalog", "A managed database for each environment"]
    answer: 1
    why: Score is a specification. Something else, such as a Compose or Kubernetes implementation, turns the file into resources.
  - q: A large share of your services use the raw pass-through field. What is the likely reading?
    options: ["The teams are being careless with it", "The abstraction does not fit their needs", "The pass-through field should be removed", "Adoption of the platform is a success"]
    answer: 1
    why: Heavy use of the exit means the main road does not go where people are going.
sources:
  - title: "Score: Specification reference"
    url: https://docs.score.dev/docs/score-specification/score-spec-reference/
    note: The workload file, containers, service and resources
  - title: "CNCF: Score"
    url: https://www.cncf.io/projects/score/
    note: Sandbox project since July 2024
  - title: "kro: Overview"
    url: https://kro.run/docs/overview
    note: ResourceGraphDefinitions, CEL, the v1alpha1 API and SIG Cloud Provider
  - title: "CNCF: Crossplane"
    url: https://www.cncf.io/projects/crossplane/
    note: Graduated in October 2025
  - title: "KubeVela: State of KubeVela 2026"
    url: https://kubevela.io/blog/2026/12/14/state-of-kubevela-2026/
    note: Release 1.12 and its definitions
  - title: "Kratix: Introduction"
    url: https://docs.kratix.io/
    note: Promises, workflows and the commercial edition
  - title: "DORA 2025 State of AI-assisted Software Development"
    url: https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf
    note: Clear feedback on tasks is the capability most correlated with a positive platform experience
---
Every platform argument ends up here. One side says developers should never see Kubernetes. The other says they will have to debug it at 3 a.m. Both are right about different things.

A developer should not have to choose a storage class. A developer must be able to see which database they got, its limits, its backups, its cost and why it is failing.

```predict
q: Your platform turns a ten-line file into forty Kubernetes and cloud objects. One of the forty fails. What does the developer most need?
options: ["A smaller abstraction with all forty fields", "The failing object, its reason and what to do, in their terms", "A ticket to the platform team"]
answer: 1
why: They do not need to write the forty. They need to find the one.
```

## A ladder

| Level | The developer writes | Trade |
| --- | --- | --- |
| Raw cloud and Kubernetes | Everything | Full power, full load |
| Shared modules and charts | Inputs, concepts still visible | Fewer mistakes |
| A platform API | `Database, size: small` | Less to know, unusual needs stick |
| A workload file | What the app needs | Infrastructure mostly out of sight |
| PaaS or serverless | Code and settings | Little to see, little to control |

Climb only as high as your developers' needs are alike, and as your team can explain what lies beneath.

## What the tools take on

**Score** is a specification: one file that says what a workload needs, which an implementation translates for Docker Compose, Kubernetes or something else. It is a CNCF Sandbox project, and the file version is still `v1b1`.

```yaml title="score.yaml"
apiVersion: score.dev/v1b1
metadata:
  name: orders
containers:
  orders:
    image: .
    variables:
      DB_HOST: ${resources.db.host}
service:
  ports:
    web:
      port: 80
      targetPort: 8080
resources:
  db:
    type: postgres
```

The `.` image is supplied at deploy time. The file says nothing about how big the database is or where it runs, and that is the point.

**Crossplane** (CNCF Graduated) and **kro** (a Kubernetes SIG subproject, API still `v1alpha1`) let you define your own API and reconcile it continuously. [The control plane lesson](/learn/infrastructure/control-planes) covers what that costs to run.

**KubeVela** (CNCF Incubating) describes an application as components and traits, with definitions that the platform team writes. **Kratix** is an open source framework from Syntasso, which also sells an enterprise edition, where each offered service is a "Promise" with an API and the workflow that fulfils it.

None of these is required. A reusable module plus a pipeline is level two or three, and you may already have it.

## Rules that hold up

- Every abstraction leaks during incidents. Link from your object to the logs, events and resources underneath.
- Design the [exit](/learn/platforms/golden-paths) before the first user hits a wall.
- Offer the API first and the screen second. What only a button can do, automation and agents cannot.
- Treat error messages as the interface. DORA's 2025 data found clear feedback on the outcome of tasks to be the platform capability most correlated with a good user experience.
- Count pass-through use, and read it as feedback.

```size
small: Stay at PaaS or plain config. Do not invent an abstraction for one application.
medium: Modules and a shared chart or two. Keep the generated resources readable, because your developers are also your operators.
large: A platform API for the few resources asked for constantly, a workload file if services are very alike, and raw access kept for those who need it.
```

## Where it still bites

The abstraction becomes a product with users, versions and breaking changes. Renaming a field is now a [migration](/learn/platforms/migrations).

It can also freeze you. A field called `size: small` hides which instance you chose until you want to change what "small" means, for two hundred databases at once. Version the meaning, not only the schema.

## When to ignore this lesson

If the same people write the application and run its infrastructure, hiding it from them adds a layer and removes nothing. Good names and a small module are enough.
