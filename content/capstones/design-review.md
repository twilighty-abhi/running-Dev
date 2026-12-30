---
title: Defend a design
summary: Write a two-page design for a product with real constraints, and survive your own review.
time: An afternoon
order: 1
---
Tiffin wants to launch in a second country in four months. Today it is one codebase, one Postgres and two app servers in one region, with 12,000 daily users. The new country expects 40,000 in the first year. Its privacy law says that customer data must be stored there. There are five engineers, and nobody works nights.

Write the design. Two pages, no more. A reader should be able to disagree with you, which means your reasons have to be on the page.

## What to hand in

1. The load, worked out from users, at launch and after a year.
2. A drawing with every part that can fail.
3. What you decided against, and what would change your mind.
4. How you deploy to two countries, and how you go back.
5. What happens when the new region is down for a day.
6. The monthly cost, within a factor of two, and the biggest line.
7. The three decisions that are hard to undo.

```rubric
must:
  - The peak load is a number, and the sum is shown.
  - Every part in the drawing is there because of the load, the law or a failure you named.
  - You say what you are not building, and the trigger that would change that.
  - Customer data has one home per country, and you say what happens to someone who travels.
  - A release reaches one country first, and rolling back does not depend on the database going backwards.
  - A day without the new region has a plan that five people can carry out in working hours.
  - The cost has a biggest line, and you know what drives it.
  - You named the hard-to-undo decisions and gave them the most space.
```

```reveal
A strong answer is usually dull. 40,000 daily users is about 230 requests a second at peak, which one modest database and three or four app servers can carry. So the load does not ask for anything new. The law does.

The simplest design that satisfies it is a second complete copy of the same system in the new country: same code, its own database, chosen by the country of the account. The two share nothing but the code and the pipeline. It costs roughly twice as much to host and very little to understand, and a bad day in one country stays there.

The tempting alternative is one global system with data placed by row. It looks elegant and puts a distributed database, cross-region latency and a hard migration in front of five people with four months. Another is Kubernetes "since we will have two regions". Nothing in the brief needs it.

The hard-to-undo decisions are the account identifier (it must be unique across countries from the first day), which country owns an account, and what may be copied out for analytics. Those deserve a page. The choice of server size deserves a line.

The part most people forget: support, invoices and reports now have two databases to look at. Say who can see what.
```
