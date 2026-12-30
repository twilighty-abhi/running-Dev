---
title: Design permissions for the day the credential is already stolen
summary: Limit what one leaked identity can do with narrow roles, outer guardrails, temporary access and a tested way in.
level: expert
minutes: 11
verified: 2026-12-31
applies: AWS IAM and Organizations (December 2026); the ideas apply to other clouds
terms: [least privilege, IAM, guardrail, data perimeter, just-in-time access, break-glass, service control policy]
models: [blast-radius, one-way-door]
check:
  - q: A role may only deploy functions, but it may also pass any role to the functions it creates. How powerful is it?
    options: ["Only as powerful as a deploy role", "As powerful as the most powerful role it can pass", "Powerless, since passing is read-only", "Limited to the region"]
    answer: 1
    why: It can create code that runs as an administrator role. Permission to hand over a role is permission to use it.
  - q: A service control policy allows everything a team needs. A user in a member account still gets access denied. Why might that be?
    options: ["SCPs only apply to the root user of an account", "SCPs expire after a day and must be attached again", "SCPs grant nothing; an identity policy must allow it too", "A new SCP takes a week to reach member accounts"]
    answer: 2
    why: An SCP sets the outer limit. Permissions still have to be granted inside it.
  - q: Your emergency administrator account signs in through the same identity provider as everyone else. What is wrong?
    options: ["It should use a shorter password", "It should be used weekly", "Nothing, if it has MFA", "It fails in the outage it exists for"]
    answer: 3
    why: Break-glass must not depend on the thing that may be broken.
sources:
  - title: "AWS IAM: Security best practices"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
    note: Temporary credentials, last accessed information and organisation guardrails
  - title: "AWS Organizations: Service control policies"
    url: https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html
    note: SCPs grant nothing and do not restrict the management account or service-linked roles
  - title: "AWS IAM: Data perimeters"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_data-perimeters.html
    note: Trusted identities, trusted resources and expected networks
  - title: "AWS IAM: Grant a user permissions to pass a role"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html
    note: PassRole and why it needs restricting
  - title: "Building Secure and Reliable Systems, chapter 5: Design for Least Privilege"
    url: https://google.github.io/building-secure-and-reliable-systems/raw/ch05.html
    note: Temporary access, multi-party authorisation and breakglass
  - title: "Netflix: Repokid"
    url: https://github.com/Netflix/repokid
    note: Removing unused permissions from roles, with rollback
  - title: "Capital One: Information on the 2019 cyber incident"
    url: https://www.capitalone.com/digital/facts2019/
    note: Scope of the data taken through a configuration vulnerability
---
Least privilege is usually argued as a way to stop mistakes. Its larger value is on the bad day: it decides whether a leaked credential is a nuisance or the end of the quarter.

Capital One's 2019 incident, which the bank traces to a configuration vulnerability, reached data on about 100 million people in the United States and 6 million in Canada. Behind a first flaw there is always the next question: what was that identity allowed to read?

```predict
q: An attacker gets the credential of a web service. The service needs to read one storage bucket and was given read on all buckets. What did the extra grant cost?
options: ["Nothing, since reading is harmless", "Every other bucket in the account", "Only a higher bill"]
answer: 1
why: The attacker uses whatever the identity may do, not what the application happens to do.
```

## Three layers, outside in

**Guardrails.** Separate accounts (or projects) for production and everything else. Above them, organisation policies that no team can override: audit logs cannot be disabled, unused regions are closed, storage cannot be made public. AWS calls these service control policies. They grant nothing; they cap what can be granted. They also do not apply to the management account, so run nothing there.

**A data perimeter.** Only your identities, reaching your resources, from your networks. A stolen key used from the attacker's own machine then fails on the network condition. It is real work, with exceptions for vendors and cloud services, and it is the layer that turns theft into a denied request.

**Narrow roles.** One role for each service and each pipeline job. Name actions and resources.

## Some permissions are administrator in disguise

Draw access as a graph, not a list. These usually lead to everything:

- passing a role to a compute service (`iam:PassRole` on `*`)
- editing or attaching policies
- creating access keys for another identity
- changing a CI workflow or image that runs with a powerful role
- reading the secret store that holds an administrator's secret

## Shrink it by watching

Nobody writes a tight policy first time. Grant, observe, remove, repeat. Cloud providers record when a permission was last used, and Netflix published Repokid, which strips unused services from role policies and keeps the old version for rollback.

The trap is the rare job. A yearly export or a disaster recovery role looks unused for eleven months. List those by name before you prune.

```json title="guardrail.json"
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "KeepTheRecord",
    "Effect": "Deny",
    "Action": ["cloudtrail:StopLogging", "cloudtrail:DeleteTrail"],
    "Resource": "*"
  }]
}
```

## No standing administrator

**Just-in-time access** means nobody holds production administrator while asleep. A person asks, gives a reason, gets a grant that expires in an hour or two, and the log shows all of it. For the most dangerous actions, require a second person.

**Break-glass** is the way in when single sign-on, the approval tool or the network is down. Give it its own credentials with hardware keys, keep them offline or split between people, page the team on every use, and test it on a schedule. An untested emergency account tends to have an expired card, a lost key or a policy that quietly locked it out.

```size
small: MFA on everything, no root use, no long-lived keys, a separate account for production.
medium: Roles per service in code, organisation guardrails, time-limited admin access and one tested emergency account.
large: A data perimeter, automated removal of unused access, two-person approval for sensitive actions, and a graph query that finds paths to administrator.
```

## Where it still bites

Policy languages have corners. An allow on a resource can admit someone your identity policies never mention, and an outer limit that is too tight breaks deploys at a bad moment. Test guardrails on one account first.

Tightness also has a cost. If getting access takes a day, people hoard it or share it. The fast path has to be the safe one.

## When to ignore it

A solo project in its own account can use a broad role and move on, as long as the account holds nothing shared and has a billing alert. Do not build a perimeter for a hobby. Do keep MFA.
