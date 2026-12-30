---
title: Split a service when teams or loads differ, not when code is messy
summary: Decide when a second deployable pays for itself, and recognise the distributed monolith.
level: design
minutes: 10
verified: 2026-12-31
terms: [monolith, microservices, distributed monolith, service boundary, deployable]
models: [count-the-pagers, blast-radius, one-way-door]
check:
  - q: Every release of the orders service requires releasing the pricing and user services in the same hour. What has the split achieved?
    options: ["Independent delivery", "More parts, no independence", "Better fault isolation by default", "Lower running cost"]
    answer: 1
    why: Services that must deploy together are one application with a network through the middle. The benefit of splitting was independence, and it is not there.
  - q: A monolith has slow tests and tangled modules. What is the best first move?
    options: ["Split it into ten services", "Fix module boundaries and the test pipeline inside it", "Rewrite it in a faster language", "Give each developer their own repository"]
    answer: 1
    why: Tangles move with the code when you split, and become remote calls. Boundaries and faster tests address the pain and keep later splitting possible.
  - q: Which part is the best candidate to run separately?
    options: ["The code one person finds ugly", "Video transcoding that needs large machines in bursts", "The settings page", "The user model that everything reads"]
    answer: 1
    why: It scales differently, can fail without stopping the rest, and has a narrow interface. The user model is the opposite, because everything depends on it.
sources:
  - title: "Twilio Segment: Goodbye Microservices (2018)"
    url: https://www.twilio.com/en-us/blog/developers/best-practices/goodbye-microservices/
    note: Why one team merged over 140 destination services, and what they gave up
  - title: "Martin Fowler: MicroservicePremium"
    url: https://martinfowler.com/bliki/MicroservicePremium.html
    note: The cost of services and when complexity repays it
  - title: "Uber: Introducing Domain-Oriented Microservice Architecture"
    url: https://www.uber.com/blog/microservice-architecture/
    note: About 2,200 critical services, organised into domains and not merged back
  - title: "Istio: Introducing istiod"
    url: https://istio.io/latest/blog/2020/istiod/
    note: A clear list of the reasons to separate, applied honestly to one system
---
A service boundary buys independence: to deploy, to scale, to fail and to be owned separately. It charges for that with a network in the middle of what used to be a function call. If you do not need the independence, you have paid for nothing.

Messy code is not a reason. Splitting a tangle gives you a tangle with timeouts.

```predict
q: A team splits each integration into its own service so that one broken partner cannot delay the others. A year later there are over 140 services. What happens next?
options: ["Delivery gets steadily faster", "The upkeep swamps the team", "Costs fall as each scales alone", "Failures disappear"]
answer: 1
why: This is Segment's account. Isolation worked, and then operating and updating well over a hundred near-identical services consumed the team.
```

## What a split must buy

Istio's maintainers listed the reasons when they merged their own control plane, and the list works for any system. Separate services make sense if at least one of these is true:

- The parts need different languages.
- Different teams run them.
- They are released at different times.
- They need to scale differently.
- They need different security permissions.

For Istio's control plane, none was true enough, so it became one binary. Add one of our own: a failure in this part must not take down that one.

## Segment, with its true scope

Segment forwards events to partner APIs. One queue for all partners meant a slow partner delayed everyone, which was a real problem, and a service and queue per partner fixed it.

Then the shared libraries drifted across repositories, load patterns differed wildly, and on-call was paged to scale quiet services. They merged the destination services into one, built a system to manage retries per destination, and put tests on recorded responses. They also wrote down the losses: a bug in one destination can now crash all of them, caching works less well, and one dependency update can break many.

It shows that isolation had a price this team could not pay. It does not show that services are wrong. Their post says they work well elsewhere in the same company.

## The distributed monolith

You have one if several of these are familiar:

- Releases go out in a fixed order, together.
- Services share database tables.
- One request passes through a long chain, each link waiting on the next.
- A small feature needs changes in five repositories.

Uber's engineers call these networked monoliths, and warned about them in 2020. Their answer at about 2,200 critical services was not to merge everything. They grouped services into domains with a single front door each. At that size, going back was not on offer.

```size
small: One application. A worker process from the same code for slow jobs.
medium: Still one application, with module owners. Separate only a part with a clearly different appetite, such as transcoding.
large: Split along team ownership, with a budget for platform work such as deployment, tracing and service ownership. Without that, each team builds its own badly.
```

## Where it bites

A monolith has one blast radius. One memory leak restarts everything, and one team's bad release holds up the rest. Feature flags, staged rollout and more than one instance reduce that without a split.

Splitting late is real work too. Fowler notes that most systems collect too many dependencies to break apart cleanly. That is why [the seams](/learn/judgement/build-the-seams) come first.

## When to ignore this lesson

If you have separate teams that already cannot share a release, or a part under different rules, such as card data, split early and keep the interface narrow.
