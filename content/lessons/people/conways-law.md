---
title: Your architecture will drift toward your meeting calendar unless you design both
summary: Use team boundaries and cognitive load as design choices, and know the limits of Conway's law before reorganising around it.
level: design
minutes: 9
verified: 2026-12-31
terms: [Conway's law, inverse Conway manoeuvre, Team Topologies, stream-aligned team, enabling team, cognitive load, interaction modes]
models: [follow-one-request, find-the-constraint, one-way-door]
check:
  - q: A company splits a monolith team into four teams. All four still change one shared database schema through one person. What should you expect?
    options: ["Four independent services", "The teams stay coupled through the schema and that person", "Faster releases from the split alone", "Each team gets its own database automatically"]
    answer: 1
    why: Moving people does not move dependencies. The shared schema and its owner still decide what can ship.
  - q: Two teams have been in "collaboration mode" for nine months to define an interface. What is the best reading?
    options: ["This is healthy teamwork and should be left to run as long as they like", "The boundary may be wrong, or one side should now offer it as a service", "Both teams should be merged with a third team that depends on them", "A coordinator should be added to run the meetings between the two teams"]
    answer: 1
    why: Collaboration is meant for a limited period of discovery. Open-ended collaboration is expensive and usually points at the boundary.
  - q: A stream-aligned team owns six services, its own cluster and the billing integration, and delivery has slowed. What do you try first?
    options: ["Add two more developers to the team as soon as possible", "Take something off the team and give it to another owner", "Introduce a more detailed planning process each sprint", "Reorganise the whole department around the six services"]
    answer: 1
    why: The team is over its limit. New people add load before they remove any, while less to own helps at once.
sources:
  - title: "Melvin Conway: Conway's Law"
    url: https://www.melconway.com/Home/Conways_Law.html
    note: The thesis, published in Datamation in April 1968
  - title: "Team Topologies: Key concepts"
    url: https://teamtopologies.com/key-concepts
    note: Four team types, three interaction modes, cognitive load and thinnest viable platform
  - title: "Colfer and Baldwin: The Mirroring Hypothesis (HBS working paper 16-124)"
    url: https://www.hbs.edu/ris/Publication%20Files/16-124_7ae90679-0ce6-4d72-9e9d-828872c7af49.pdf
    note: Review of 142 studies, common but not universal, and weak support in open collaborative projects
---
In 1968 Melvin Conway argued that an organisation which designs a system produces a design whose structure copies the organisation's communication structure. Two modules cannot fit together unless their authors talk, so the lines of talk end up in the code.

Read it as a force, not as fate. It acts on you whether you plan for it or not, and it can be resisted at a price.

```predict
q: A later review looked at 142 studies of whether organisations and technical designs mirror each other. What did it find for open collaborative projects, mostly software?
options: ["Strong support, stronger than in firms", "The studies did not support it", "No studies existed"]
answer: 1
why: Firm and industry studies found mirroring common but not universal. Open collaborative projects mostly did not, and the authors suggest digital tools allow other ways to coordinate.
```

## How much to believe

Colfer and Baldwin's review is the best single check on the popular version. Inside firms, ties between people and dependencies in code often match. They do not always, and a good modular interface, or a strong working relationship across a boundary, can break the pattern on purpose.

So the **inverse Conway manoeuvre**, shaping teams to get the architecture you want, is a reasonable bet and not a mechanism. It fails when only the boxes move, while the shared database, the release train and the single approver stay.

## Team Topologies in one table

| Team type | For | Watch for |
|---|---|---|
| Stream-aligned | One slice of the business, built and run end to end | Owning more than it can hold |
| Platform | An internal product that speeds up those teams | A ticket queue with a new name |
| Enabling | Helping a team gain a skill, then leaving | Staying, and doing the work for them |
| Complicated subsystem | A part needing deep specialism | Being created for any hard problem |

And three ways for teams to work together: **collaboration** for a defined period to discover something, **X-as-a-Service** where one consumes what another provides, and **facilitation** where one coaches another. Write the current mode beside each dependency. "We need to coordinate better" is not one of them.

The idea that ties it together is **cognitive load**: a team can only own so much before it decides badly and slowly. It has no unit. Ask the team which of their responsibilities they would be afraid to be paged for.

## Reorganise on purpose

Draw the dependencies first: for your last ten changes, which other teams did you wait for? Then move the smallest thing that removes the most waiting, which may be one service's ownership, an API or a permission. Moving people is the expensive step, because trust and knowledge do not move with the chart.

```size
small: One team. Keep module boundaries clean in one codebase, and do not invent services to mirror future teams.
medium: Two to five stream teams with clear service ownership, and a thinnest viable platform that may be a template and a page.
large: Name each team's type and each dependency's mode, review them twice a year, and change a few boundaries at a time.
```

## Where it still bites

Real organisations have teams that are two types at once, and history that no diagram captures. The four types are a vocabulary for noticing problems. Team Topologies' own site says it is not mainly a way to draw a new org chart.

Frequent reorganisation has its own cost. A boundary that is slightly wrong and stable can beat a better one every year.

## When to ignore this lesson

With one team, the communication structure is a single room and the law has little to say. Split the code when it hurts, not in anticipation of teams you have not hired. See [monolith or services](/learn/judgement/monolith-or-services).
