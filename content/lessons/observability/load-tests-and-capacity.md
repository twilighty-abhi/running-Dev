---
title: A load test that waits for each reply will hide the collapse
summary: Test with arrivals that do not slow down, find the knee, and keep headroom you can defend.
level: design
minutes: 10
verified: 2026-12-31
applies: k6 executors
terms: [load testing, capacity planning, Little's law, coordinated omission, goodput, headroom, queueing]
models: [queues-explode, find-the-constraint, numbers-before-opinions]
check:
  - q: A test runs 100 virtual users who each send a request and wait for the reply. The service slows from 100 ms to 2 s. What happens to the load?
    options: ["It stays the same, because there are still 100 users", "It rises, because users retry", "It falls to about a twentieth, so the test eases off as the service suffers", "It stops"]
    answer: 2
    why: Each user sends the next request only after the reply. 100 users at 100 ms make 1,000 a second, and at 2 s only 50.
  - q: A service handles 2,000 requests a second at 150 ms each. How many requests are in progress on average?
    options: ["13", "300", "2,150", "3,000"]
    answer: 1
    why: Little's law says in progress equals rate times time, 2,000 x 0.15 = 300. If latency rises to 1.5 s you need ten times the slots.
  - q: An overload test pushes far past capacity. What result do you want?
    options: ["Every request succeeds in the end, though slowly", "Goodput levels off and stays level, and the service recovers when load drops", "The service crashes quickly and restarts", "Latency stays flat"]
    answer: 1
    why: Refusing the excess keeps the useful work flowing. Collapse to zero, or failure to recover, is the thing the test exists to find.
sources:
  - title: "Grafana k6: Open and closed models"
    url: https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/
    note: Closed models start a new iteration only when the last one finishes
  - title: "Amazon Builders' Library: Using load shedding to avoid overload"
    url: https://builder.aws.com/content/3Eun1EEyX6p2e3VYNyRLSJzLuMV/using-load-shedding-to-avoid-overload
    note: Goodput, testing far past the breaking point, plateau as the ideal
  - title: "Google SRE Book: Addressing Cascading Failures"
    url: https://sre.google/sre-book/addressing-cascading-failures/
    note: Queue sizing, recovery being harder than prevention, testing to failure
---
Real customers do not queue politely behind their own previous request. When your service slows, they keep arriving, and some press the button again. A test where each virtual user waits for a reply does the opposite: it sends less as you get slower, and reports a gentle curve.

k6 calls this a **closed model**. Its arrival-rate executors use an **open model**, which starts requests at the rate you set whatever the service does.

```predict
q: A service needs 100 ms per request and requests arrive at random. Roughly how does response time at 90% busy compare with 50% busy, on a single worker?
options: ["About the same", "About 1.8 times", "About 5 times"]
answer: 2
why: For one simple queue, response is about service time / (1 - busy). That is 200 ms at 50% and 1,000 ms at 90%.
```

See it in the [queueing lab](/labs/queueing): raise busy from 70% to 95% and watch the p99. Then add workers, and make the work uneven.

## Write the test

```
import http from 'k6/http';

export const options = {
  scenarios: {
    ramp: {
      executor: 'ramping-arrival-rate',
      startRate: 50, timeUnit: '1s',
      preAllocatedVUs: 500, maxVUs: 2000,
      stages: [{ target: 600, duration: '20m' }],
    },
  },
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(99)<800'] },
};

export default function () {
  http.get('https://staging.tiffin.example/menu');
}
```

If k6 reports dropped iterations, the load generator ran out of virtual users, and you are no longer testing the rate you think.

## Find the knee, then go past it

Raise the rate in steps and plot **goodput**: replies that are correct and in time. The knee is where latency turns upward and goodput stops following offered load. Keep going. Amazon's advice is that if you have not tested far past the breaking point, assume it fails in the worst way.

Then drop the load and watch. A service that stays broken after the load has gone has a feedback loop, such as retries or restarts, and that is the most valuable thing a test can find. You can watch one in the [retry storm](/incident/retry-storm).

Run it against production-like data. An empty database makes every query fast.

## Turn the result into capacity

Suppose one server does 200 requests a second at acceptable latency and the forecast peak is 1,100. Run at no more than 70% of the knee, so 140 usable, giving 8 servers. Add one so that losing a server is uneventful: 9. The 70% is a rule of thumb. Choose it from how bursty you are and how long new capacity takes to arrive.

Then check the things that do not scale with your app: database connections, third-party rate limits, cloud quotas.

```size
small: One ten minute test before a launch you care about. Note where it broke.
medium: A ramp past the knee before big events and after major changes, in staging sized like production.
large: Continuous load tests of each release for per-unit capacity, overload and recovery tests, and capacity reviews that include lead times.
```

## Where it still bites

Per-server capacity drifts with every release, so a number from March is a guess in December. Caches make a repeated test look better than the real mix. Autoscaling hides the knee until it hits a quota.

## When to ignore this lesson

If peak is 3 requests a second and one server idles, do not build a load testing programme. Do check that a burst from a newsletter will not exhaust your database connections.
