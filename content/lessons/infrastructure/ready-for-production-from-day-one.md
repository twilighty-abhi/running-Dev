---
title: Production readiness is mostly decisions you can make in the first week
summary: Start a service with the structure, config, health and shutdown behaviour it needs, plus a readiness checklist sized to your users.
level: design
minutes: 12
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [twelve-factor, config, health check, graceful shutdown, readiness, checklist, stateless]
models: [follow-one-request, smallest-version]
check:
  - q: A required setting is missing in production. When should you find out?
    options: ["On the first request that needs it", "At startup, with the process refusing to start", "From a customer", "At the next audit"]
    answer: 1
    why: Failing at startup stops the rollout while old instances still serve. Failing on a request ships the mistake to users.
  - q: A user's upload is written to the local disk of the web server. You add a second server. What breaks?
    options: ["Nothing, both servers share the disk", "The other server cannot find the file", "Uploads only become somewhat slower", "The load balancer rejects the upload"]
    answer: 1
    why: Half of requests land on a server without it, and replacing the server loses it. Stateless means the process holds nothing you cannot lose. Files go to object storage, sessions to a shared store.
  - q: Which item on a readiness checklist is most often claimed and never tested?
    options: ["A README exists", "Backups can be restored", "The code is in Git", "There is a Dockerfile"]
    answer: 1
    why: A backup job that reports success says nothing about restoring. Time a restore once before launch.
sources:
  - title: "The Twelve-Factor App"
    url: https://12factor.net/
    note: The original method for services
  - title: "The Twelve-Factor App: Config"
    url: https://12factor.net/config
    note: Separating config that varies between deploys from code
  - title: "Kubernetes: Pod termination"
    url: https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/
    note: SIGTERM, grace period and SIGKILL
  - title: "Kubernetes: Liveness, readiness and startup probes"
    url: https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/
    note: What each probe does on failure
---
Most painful production work is retrofitting: finding where state hides, adding a shutdown handler during an outage, discovering that nobody can restore the database. Each takes an hour at the start and weeks later.

```predict
q: A service works perfectly on one server. Which habit will hurt first when you add a second?
options: ["Logging to standard output", "Keeping sessions in process memory", "Reading config from the environment"]
answer: 1
why: The next request may reach the other server, which has never heard of the session.
```

## A shape to start from

```text
orders/
  cmd/            the entry points: server, worker, migrate
  internal/
    config/       load and validate, in one place
    health/       the two endpoints
    orders/       the business code, by domain
  migrations/
  deploy/
  Dockerfile
  compose.yaml    the app and its database, locally
  .env.example    every setting, with no real values
  README.md       run, test, deploy, roll back, who to call
```

Group code by what it does for the business, not by kind of file. One image runs the server, the worker and the migration with different commands, so they never disagree about the schema.

## The twelve factors, as they age

The twelve-factor method is still a good default: one codebase, declared dependencies, config in the environment, stateless processes, logs as a stream. Revise three things.

- **Secrets** deserve better than a long-lived environment variable. Prefer the platform's identity, or a mounted file that can rotate.
- **Stateless** means nothing you cannot lose. Sessions, uploads and scheduled jobs each need a named home.
- **Logs** are one signal. Add a metrics endpoint and request IDs from the start.

## Fail at startup

```bash
#!/bin/sh
set -eu
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${PAYMENT_API_URL:?PAYMENT_API_URL is required}"
PORT="${PORT:-8080}"
exec /app/server --port "$PORT"
```

In code, do the same in one `config` package: parse into typed values, report every missing one at once, and exit. `exec` makes the server PID 1, so that it receives signals.

## Health and shutdown

Give the app two endpoints. One says the process is not stuck and checks nothing else. One says this instance can take traffic now. A database check in the first turns a slow database into a restart of everything. [Probes without self-harm](/learn/kubernetes/probes-without-self-harm) has the detail.

On SIGTERM: keep serving briefly while load balancers catch up, stop accepting new work, finish what is in flight, stop consumers, then exit. Kubernetes allows 30 seconds by default before SIGKILL. Design jobs so that being killed half way is safe, because one day it will be. [PID 1 and graceful shutdown](/learn/linux/pid-1-and-graceful-shutdown) shows the race.

## Decide before launch

These are expensive to add later: tenant and user IDs in every table, [idempotent](/learn/designing-for-failure/idempotency) writes for anything that charges or sends, [timeouts](/learn/designing-for-failure/timeouts-and-deadlines) on every outgoing call, and migrations that [expand before they contract](/learn/databases/expand-and-contract).

## The checklist

| Area | Ready when |
|---|---|
| Owner | A name and a way to reach them are in the README |
| Ship | One command or merge deploys; rollback has been tried |
| Config | Validated at startup; no secret in Git or the image |
| Health | Both endpoints exist; shutdown drops no requests under load |
| Data | A restore has been timed; deletion protection is on |
| Signals | Errors and latency visible; one alert that reaches a person |
| Limits | A load test number; quotas of dependencies known |
| Failure | For each dependency, what users see when it is down |

```size
small: Owner, one-command deploy, validated config, backups with one tested restore, and an uptime check that messages you. Skip the rest.
medium: The whole table, checked in the pull request that launches the service. Two instances, and alerts on errors and latency.
large: The table as automated checks per service, with SLOs, staged rollout and load tests, and a human review only for new kinds of risk.
```

## Where it still bites

A checklist can be ticked without being true. Prefer items a machine can verify, and items you prove by doing: kill an instance, restore a backup, roll back.

It also cannot see design mistakes. A service can pass every line and still call one dependency a hundred times per page.

## When to ignore this lesson

A prototype that tests whether anyone wants the thing should be thrown together. Say out loud that it is a prototype, keep real customer data out of it, and give it an end date, because prototypes that survive become production without anyone deciding.
