---
title: A dashboard should answer one question, and the first screen should answer it fast
summary: Lay out dashboards for someone who has just been woken, and delete the ones nobody opens.
level: design
minutes: 7
verified: 2026-12-31
terms: [Grafana, graphs, RED dashboard, drill-down, annotations, sprawl]
models: [make-it-visible, what-changed]
check:
  - q: Latency rose at 14:02. Which addition to the graph would most quickly suggest a cause?
    options: ["More percentile lines", "Markers for deploys, flag flips and config changes", "A longer time range", "The same graph per pod on 200 panels"]
    answer: 1
    why: Most incidents follow a change. Markers put the change and the symptom on one axis, so the question "what happened at 14:02?" answers itself.
  - q: A team has 340 dashboards, many of them copies with one host name changed. What is the best first move?
    options: ["Buy a faster database so that all of the dashboards load quickly", "Add a folder for each engineer", "Replace copies with one dashboard using a variable, and delete those nobody opens", "Keep all, storage is cheap"]
    answer: 2
    why: Copies drift apart, so during an incident nobody knows which is right. Variables give one dashboard for every host.
  - q: What belongs on the first screen of a service dashboard?
    options: ["CPU and memory graphs for every pod in the service", "Request rate, errors and latency for the service, against its target", "All metrics the exporter offers", "A list of recent log lines only"]
    answer: 1
    why: The first question is whether customers are hurt and since when. Resource graphs help afterwards, when you know where to look.
sources:
  - title: "Grafana: Dashboard best practices"
    url: https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/
    note: RED for services, USE for resources, drill-down, variables against sprawl
  - title: "Google SRE Book: Monitoring Distributed Systems"
    url: https://sre.google/sre-book/monitoring-distributed-systems/
    note: Dashboards answer basic questions, golden signals, simplicity
---
A dashboard is read in two moods. On a calm afternoon you can browse. At 3 a.m. you have half your attention and one question: are customers hurt, how badly, since when, and what changed?

Design for the second mood. Sixty panels of everything the exporter offers invite you to spot patterns that are coincidences.

```predict
q: Which of these is the most useful thing to put at the top of a checkout service dashboard?
options: ["Heap usage per pod, with the memory limit drawn", "Failed checkouts as a share of attempts, with the target line", "Disk I/O of the database"]
answer: 1
why: It tells you at a glance whether this is an incident. The other two are places to look once you know it is.
```

## The first screen

Top to bottom, no scrolling:

1. Is it broken? The indicator against its target, and budget remaining.
2. How is it behaving? Request rate, errors, duration. Grafana's guidance puts rate and errors on the left and latency on the right, with rows in the order data flows.
3. What changed? Deploy and flag markers on those same graphs.
4. Where next? Links to each dependency's dashboard, and to logs and traces for this time range.

Below that, or one click away, resource graphs for the suspects: utilisation, saturation and errors.

## Rules that keep graphs honest

- Start y axes at zero unless you say why not. A flat line that wiggles looks like a cliff when zoomed.
- Show percentiles from histograms, never an average of percentiles.
- Same units, same colours, same time range across panels. CPU as a share of cores, not as raw seconds.
- Say what a missing line means. A gap may be an outage or a broken scrape.
- Give every graph a title that is a question or a plain noun, and a threshold line where one exists.

## One source, one owner

Use variables for service, region and environment, so that one dashboard serves all of them. Keep the JSON in version control and generate it where you can. Then a fix reaches every service and a review can catch a broken query.

Once a quarter, delete what nobody has opened. A dashboard with no owner is wrong more often than you expect, and it is the one a new engineer will trust.

```size
small: One page from your hosting provider plus one with requests, errors and latency. Do not build more.
medium: One overview per service from a shared template, linked from its alerts, with deploy markers.
large: A hierarchy (product, service, instance) with drill-down, generated from code, and usage data to prune it.
```

## Where it still bites

Dashboards only answer questions somebody thought of. A novel failure needs ad hoc queries, so make sure people can run them and have practised.

Long ranges and many series make queries slow, and a slow dashboard during an incident is loaded again and again by everyone at once. Precompute the heavy panels with recording rules.

## When to ignore this lesson

A temporary dashboard built during an investigation can be as messy as it likes. Delete it when the incident is closed, or tidy it and give it an owner.
