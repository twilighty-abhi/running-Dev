---
title: A config file can take down more servers than your code can
summary: Give config, rules, data files and flags a staged path, and make programs survive a bad one.
level: diagnose
minutes: 10
verified: 2026-12-31
terms: [configuration change, last known good, fail open, fail closed, fail stale, global push, kill switch]
models: [what-changed, blast-radius, undo-first]
check:
  - q: Servers are failing and nothing has been deployed for two days. A rules file is rebuilt every few minutes. What do you check?
    options: ["The last code release again", "What data and config changed just before the errors began", "Whether the servers need more memory", "Whether the pipeline is green"]
    answer: 1
    why: An empty deploy log rules out one kind of change. Generated files, flags, rules and certificates change without it.
  - q: A generated config file is larger than a program can accept. What should the program do?
    options: ["Exit so that someone notices", "Keep the last good file, and raise an alert", "Restart until it loads", "Accept as much as fits, silently"]
    answer: 1
    why: Exiting turns a bad file into an outage on every machine that reads it. Keeping the old copy keeps serving while telling you something is wrong.
  - q: Locations crash on loading a bad file that is still being sent. Why is restarting everything a poor move?
    options: ["Restarting deletes the logs you need", "They load the same bad file again", "Restarting also disables all the alerts", "The file is removed by the restart"]
    answer: 1
    why: The cause is outside the process, and everything is down while it restarts. Stop the sending and restore a good file, or stop reading the file, before restarting anything.
sources:
  - title: "Cloudflare: outage on November 18, 2025"
    url: https://blog.cloudflare.com/18-november-2025-outage/
    note: A generated feature file doubled in size, was sent everywhere and crashed the proxy
  - title: "Cloudflare: outage on December 5, 2025"
    url: https://blog.cloudflare.com/5-december-2025-outage/
    note: A kill switch sent through a global configuration system that reaches the fleet in seconds
  - title: "Google Cloud: incident of 12 June 2025"
    url: https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW
    note: An invalid quota update distributed globally
  - title: "Cloudflare: Code Orange, Fail Small is complete"
    url: https://blog.cloudflare.com/code-orange-fail-small-complete/
    note: Health-mediated rollout for config, last known good, fail open or closed
  - title: "CrowdStrike: Channel File 291 root cause analysis"
    url: https://www.crowdstrike.com/wp-content/uploads/2024/08/Channel-File-291-Incident-Root-Cause-Analysis-08.06.2024.pdf
    note: A content update crashed Windows machines; staged rings added for such updates
  - title: "Amazon Builders' Library: Automating safe, hands-off deployments"
    url: https://builder.aws.com/content/3ErTKQOTKc5NIw031UePBPxTQ6I/automating-safe-hands-off-deployments
    note: Separate pipelines, with the same safety, for config and feature flags
---
Code gets review, tests, a canary and a rollback. Then a scheduled job writes a file and copies it to every server at once, and nobody calls that a deploy.

The server cannot tell the difference. Anything that changes its behaviour can break it, and whatever skips the staged path reaches everyone at full speed.

```predict
q: A job rebuilds a bot-blocking rules file every few minutes and sends it to 20 locations. One build is broken. The last code release was two days ago. What does the failure look like?
options: ["One location fails and stays the only one", "Errors spread as locations pick up the file, with an empty deploy log", "Nothing happens until the next code release", "The job reports an error and sends nothing"]
answer: 1
why: Each location fails when it loads the file, so it looks like something spreading, perhaps an attack. Nothing in the release history explains it, which is where people lose time.
```

## Three public examples

On 18 November 2025, a database permissions change at Cloudflare made a query return duplicate rows. The query built a feature file for bot detection, rebuilt every few minutes and sent to the whole network. The file doubled, passed a limit in the proxy, and the proxy failed on requests. Good and bad files alternated for a while, so the network kept recovering and failing, and responders first suspected an attack.

On 5 December 2025, again at Cloudflare, engineers used a kill switch to turn off an internal test rule. It travelled through a system that reaches the whole fleet within seconds, and met an old bug. The incident lasted about 25 minutes. A safety control is a change too.

On 12 June 2025, Google reported that an invalid automated quota update, distributed globally, made external API requests fail across many products.

The [Cloudflare](/replays/cloudflare-november-2025) and [Google](/replays/google-cloud-june-2025) outages are worth stepping through.

CrowdStrike's July 2024 crash has the same shape: a content update, not a new sensor release, reached Windows machines and crashed them. One of its stated fixes was to send such updates through successive rings with bake time.

## Give it the same path

- **Version it.** You must be able to say which file is live and put the previous one back.
- **Validate at the source.** Check size, row count, schema and how much it differs from the last one. Refuse to publish a surprise.
- **Stage it.** One location, wait, check health, widen. Amazon runs config and flag changes through their own pipelines with the same automatic rollback as code.
- **Keep the last good copy where it is used.** A program that cannot parse the new file should keep the old one and complain.
- **Decide how it fails without any.** Failing open serves traffic without the feature. Failing closed refuses it. A bot filter should usually fail open. A permission check should not.

```bash
new=rules.new.json; old=rules.json
jq -e '.rules | length > 0 and length <= 200' "$new" >/dev/null || exit 1
[ "$(wc -c < "$new")" -le $(( $(wc -c < "$old") * 3 / 2 )) ] || exit 1
```

The first check refuses an empty list or one over the program's limit. The second refuses a file more than half as big again as the live one.

## When it is already spreading

In the [live incident](/incident/bad-config) you have 20 locations and a file that is still being sent. The order that works:

1. **Stop using the file** if a switch exists. Turning bot blocking off lets some bots through and brings customers back at once.
2. **Put back the last good file**, and make sure the sender carries that one.
3. Turn the feature on again once every location is healthy.

Stopping the sender alone leaves the broken locations broken. Restarting loads the same file again. Rolling back old code changes nothing.

```size
small: Keep config in Git, apply it through the same deploy as code, and keep the previous copy on the server.
medium: Validate in CI, ship to one server first, and put config and flag changes on the same timeline as deploys.
large: Treat every pusher of data as a release system. Stage it, health-check it, keep the last known good in the consumer, and make sure the off switch does not depend on what it switches off.
```

## Where it still bites

Speed is sometimes the point. Attack rules and fraud lists lose value by the hour. Stage them in minutes rather than days, but do stage them. Cloudflare reports that most of its internal config changes now roll out progressively with health checks.

Validation checks what you thought of. The consumer's own tolerance is what saves you from the rest, so feed it rubbish in tests.

Some changes have no author on the day: an expiring certificate, a date rolling over, a table growing past a limit.

## When to ignore this lesson

A setting read by one server, changed by hand and reverted in seconds, needs no pipeline. The bar rises with how many machines read it, how fast it arrives and whether a bad value can stop them starting.

See the staged version drawn out in [the config push story](/stories/the-config-push).
