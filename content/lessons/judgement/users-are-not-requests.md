---
title: Ten thousand users is about 58 requests a second
summary: Turn a user count into peak load in two minutes, and know which of your assumptions matters most.
level: operate
minutes: 9
verified: 2026-12-31
terms: [back-of-envelope, estimation, peak factor, DAU, requests per second, headroom]
models: [numbers-before-opinions]
check:
  - q: An app has 50,000 daily users making 40 requests each, with a peak of five times the average. What is the peak in requests a second?
    options: ["About 23", "About 115", "About 580", "About 2,000"]
    answer: 1
    why: 50,000 x 40 is 2 million a day, or about 23 a second on average. Five times that is about 115. Stopping at 23 is the common mistake.
  - q: A product sends one push message to all 200,000 users at noon and 30% open it within two minutes. Each open makes 5 requests. Which estimate matters?
    options: ["The daily average", "The rate in those two minutes", "The monthly active users", "About 60 requests a second"]
    answer: 1
    why: 200,000 x 0.3 x 5 is 300,000 requests in 120 seconds, or 2,500 a second. You caused this peak, so no ordinary daily peak factor covers it.
  - q: A service takes 300 requests a second and each spends 100 ms inside it. How many are in progress at once?
    options: ["3", "30", "300", "3,000"]
    answer: 1
    why: Little's law says requests in progress equal arrival rate times time in the system, so 300 x 0.1 is 30. If latency rose to 2 seconds it would be 600 with no extra traffic.
sources:
  - title: "Twitter: New Tweets per second record, and how (2013, archived)"
    url: https://web.archive.org/web/20231229172520/https://blog.twitter.com/engineering/en_us/a/2013/new-tweets-per-second-record-and-how
    note: An average near 5,700 Tweets a second against a one-second peak of 143,199
  - title: "Nick Craver: Stack Overflow, the architecture, 2016 edition"
    url: https://nickcraver.com/blog/2016/02/17/stack-overflow-the-architecture-2016-edition/
    note: One day of real request and query counts
  - title: "Google SRE Book: Production Services Best Practices"
    url: https://sre.google/sre-book/service-best-practices/
    note: N+2, load testing over tradition, and launch traffic above steady state
  - title: "Marc Brooker: Telling Stories About Little's Law"
    url: https://brooker.co.za/blog/2018/06/20/littles-law.html
    note: Concurrency, arrival rate and latency, and how they push each other
---
"We need to handle 100,000 users" is not a load. Servers do not see users. They see requests, and mostly they see them at lunchtime.

The conversion takes two minutes and ends a surprising number of design meetings.

```predict
q: An app has 10,000 daily users. Each makes about 100 requests a day, and the busiest period is five times the average. How many requests a second must it survive?
options: ["About 6", "About 60", "About 600", "About 6,000"]
answer: 1
why: 10,000 x 100 is a million requests a day, which is about 12 a second on average and 58 at five times that.
```

## The sum

```
average per second = daily users x requests per user / 86,400
peak per second    = average x peak factor
```

A day has 86,400 seconds. Call it 100,000 and you are wrong by 14%, which is far less than your guess about users. This course uses 100 requests per daily user and a peak of five, unless it says otherwise. Both are assumptions to replace with your logs.

| Daily users | Requests a day | Average a second | Peak a second |
|---|---|---|---|
| 100 | 10,000 | 0.1 | 0.6 |
| 1,000 | 100,000 | 1.2 | 6 |
| 10,000 | 1 million | 12 | 58 |
| 100,000 | 10 million | 116 | 580 |
| 1 million | 100 million | 1,160 | 5,800 |

Ask which users you were given. Registered, monthly, daily and online at this moment can differ by a factor of a hundred. A product with 100,000 sign-ups and 4,000 daily users is a 4,000-user system.

## The peak factor is the guess that matters

A tool used across time zones is flat. A lunch app in one city does most of its day in two hours. A ticket sale does it in two minutes. Five is a reasonable start for an app in one country, and it is useless for a launch, a push message or a televised moment.

Real peaks can be large. In August 2013 Twitter reported an average of about 5,700 Tweets a second and a one-second record of 143,199, roughly 25 times higher, while people in Japan watched a film on television. For events you schedule yourself, skip the factor and count: how many people, how many requests each, in how many seconds.

## From rate to work in progress

Little's law: requests in progress = arrival rate x time each one takes. At 58 a second and 200 ms, about 12 requests are in flight. A modest server does not notice.

Now let the database slow down so that requests take 3 seconds. The same traffic means 174 in flight, and if your connection pool holds 20, the other 154 are waiting. Nothing about your users changed. This is why load estimates must travel with a latency.

## Do the other sums too

Storage: 10,000 orders a day at 2 kB each is 20 MB a day, about 7 GB a year before indexes. That is small. Photos are not: the same 10,000 orders with a 3 MB picture each is 30 GB a day. One sum says "any database" and the other says "object storage, from the start".

Practise until it is automatic with [users to requests](/drills/users-to-requests) and then [requests to servers](/drills/requests-to-servers).

```size
small: Do the sum once, to confirm that load is not your problem. Under one request a second, it is not.
medium: Replace both assumptions with real figures from your access logs. Note the busiest minute of the last month and keep it next to your capacity.
large: Estimate per endpoint, because the mix matters more than the total. Recheck each quarter and before every campaign, and load test against the peak you wrote down.
```

## Where it bites

An average request does not exist. One search query can cost a hundred times what a menu lookup costs, so 58 requests a second of the wrong kind can hurt. Count the expensive ones separately.

Clients make load of their own. A mobile app that polls every ten seconds, or retries at once on failure, can double your traffic at the worst moment. And a launch often brings more than the steady state that follows it, which Google's SRE book warns about plainly.

## When to skip the estimate

If you already have traffic, read the graphs. A measurement beats any sum, and the sum is only for what you have not seen yet.

If the answer is a thousand times below what one machine does, stop there. Refining 0.6 requests a second to 0.8 is a way of avoiding other work.
