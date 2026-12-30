---
title: A control plane fixes drift continuously, including the fix you made on purpose
summary: Decide whether to offer infrastructure as a Kubernetes API with Crossplane or kro, and set the safety catches before anything stateful goes in.
level: expert
minutes: 10
verified: 2026-12-31
applies: Crossplane 2, kro 0.11
terms: [control plane, Crossplane, kro, CRD, Kubernetes resource model, composition, reconciliation]
models: [static-stability, count-the-pagers]
check:
  - q: A database managed by Crossplane is resized by hand in the cloud console during an incident. Nothing else is done. What happens?
    options: ["The change stays until the next release", "The controller sets it back to the declared size", "The database is deleted", "The change is committed to Git"]
    answer: 1
    why: Reconciliation is continuous. Change the declaration, or pause the resource first.
  - q: Someone deletes a CustomResourceDefinition in the cluster. What happens to the objects of that type?
    options: ["They are kept as ConfigMaps", "They are all deleted", "They become read-only", "Nothing"]
    answer: 1
    why: Kubernetes uninstalls the endpoint and deletes the stored objects. If they stand for cloud resources, their deletion rules now matter very much.
  - q: When is a control plane worth running?
    options: ["As soon as you open a first cloud account", "When many teams need self-service resources", "When your plans have become slow to run", "When you want to stop keeping config in Git"]
    answer: 1
    why: It adds a highly available cluster that holds cloud credentials, which someone must operate. The payoff is an API that many users call without a ticket.
sources:
  - title: "Crossplane: What's Crossplane?"
    url: https://docs.crossplane.io/latest/whats-crossplane/
    note: Custom APIs and continuous drift correction
  - title: "Crossplane: What's new in v2"
    url: https://docs.crossplane.io/latest/whats-new/
    note: Namespaced resources and composing any Kubernetes resource
  - title: "Crossplane: Managed resources"
    url: https://docs.crossplane.io/latest/managed-resources/managed-resources/
    note: Management policies and the pause annotation
  - title: "kro: Overview"
    url: https://kro.run/docs/overview
    note: ResourceGraphDefinitions, CEL and the v1alpha1 API
  - title: "Kubernetes: Extend the API with CustomResourceDefinitions"
    url: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/
    note: Deleting a definition deletes all its objects
---
Terraform compares and acts when you run it. A control plane never stops running: it observes, compares and acts for as long as the object exists. That is the whole difference, and both the benefit and the danger follow from it.

```predict
q: Your control plane cluster is down for three hours. What happens to the databases it created?
options: ["They stop with it", "They keep running, but nobody can change them through it", "They are deleted and recreated later"]
answer: 1
why: The cloud runs the database. The controller only manages it. Losing the manager stops changes and repairs, not the service.
```

## The same model, extended

Kubernetes objects have a spec you write and a status that controllers report. A CustomResourceDefinition adds your own type to that API, and you get access control, admission policy, audit and GitOps for it without building any of them.

```yaml title="what a developer writes"
apiVersion: platform.tiffin.example/v1
kind: Database
metadata: { name: orders, namespace: team-orders }
spec:
  size: small
  backups: standard
```

Behind it, a platform team defines what those two words create.

**Crossplane** uses providers to manage cloud resources, and compositions to expand your type into them. Since version 2, composite and managed resources are namespaced, and a composition can include any Kubernetes resource.

**kro** turns a ResourceGraphDefinition into a new API, wiring resources together with CEL expressions. It composes Kubernetes objects, so for cloud resources it needs the cloud's own operators underneath. Its API is still `v1alpha1`.

```scene
caption: The controller keeps pulling the real resource back to what the object says.
nodes:
  dev: { k: person, at: [1, 6], n: Developer }
  api: { k: control, at: [5, 6], n: Kubernetes API, sub: Database object }
  ctl: { k: server, at: [9, 6], n: Controller }
  cloud: { k: db, at: [13, 6], n: Cloud database }
links: [[dev, api], [api, ctl], [ctl, cloud], [cloud, ctl, back]]
```

## Against plan and apply

| | Plan and apply | Control plane |
|---|---|---|
| Drift | Seen at the next plan | Corrected on each reconcile |
| Preview | A plan to read | Little or none |
| Record | A state file | The cluster's datastore and the cloud |
| Hand-made emergency change | Survives until the next apply | Reverted unless paused |
| Who uses it | People who write modules | Anyone who can create an object |
| What you operate | A pipeline | A cluster with cloud credentials |

The missing preview matters most. A change to a composition can alter every database built from it, and no plan shows you which.

## Safety catches, before the first database

1. **Pausing.** Crossplane's `crossplane.io/paused: "true"` annotation stops reconciliation of one resource. Put it in the incident runbook.
2. **Deletion.** Crossplane's `managementPolicies` control what it may do to the real resource. Leave `Delete` out for data, so that removing the object leaves the database.
3. **Definitions.** Deleting a CRD deletes every object of that type. Restrict who can, and deny it by policy.
4. **Changes to compositions.** Roll them to a few consumers first, as you would [any change that reaches everyone](/learn/safe-delivery/config-is-a-deploy).
5. **Rebuild.** Keep the objects in Git, and test that a fresh control plane adopts existing resources and does not create duplicates.

```size
small: Do not. One Terraform or OpenTofu repository does this with far less to run.
medium: Usually still not. A module and a pipeline with a short form cover self-service for a handful of teams.
large: Worth it for a few high-volume resource types, offered by a platform team that runs the control plane as a production service. Keep networks and accounts in plan and apply.
```

## Where it still bites

Debugging goes through layers: your object, the composite, the managed resource, the provider's logs, the cloud. Practise following one request down before users depend on it.

It can be circular. If the control plane builds the cluster it runs on, you need another way to build the first one.

## When to ignore this lesson

If your developers do not create infrastructure, or create it twice a year, an API for it solves nothing. How much to hide from them is a platform question: see [how much to hide](/learn/platforms/how-much-to-hide).
