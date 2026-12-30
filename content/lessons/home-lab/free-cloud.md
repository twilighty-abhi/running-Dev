---
title: Free cloud is good for an evening and risky for anything you would miss
summary: Know what is still free at the end of 2026, what each offer does when it ends, and how to leave no bill behind.
level: operate
minutes: 8
verified: 2026-12-31
applies: Offers as published in late December 2026
terms: [free tier, Always Free, credits, budget alert, surprise bill, Codespaces]
models: [one-way-door, make-it-visible]
check:
  - q: You set a budget alert for US$5 before starting a lab. A forgotten load balancer runs for a month. What did the alert do?
    options: ["Stopped the load balancer at US$5", "Told you about the spend, and stopped nothing", "Refunded the amount above US$5", "Deleted the whole project"]
    answer: 1
    why: A budget alert is a message. Spending continues until you remove the resource, so the habit that protects you is destroying what you created.
  - q: Your only copy of a learning project is on an AWS Free account plan. Six months pass. What happens?
    options: ["It moves to paid billing automatically", "The account closes, and data is later deleted", "Nothing changes while it stays idle", "Only the credits are removed"]
    answer: 1
    why: The Free plan ends after six months or when credits run out. AWS keeps the content for 90 days. Code and data belong somewhere else as well.
sources:
  - title: "Oracle Cloud: Always Free resources"
    url: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
    note: Arm and AMD shapes, storage, transfer, idle reclaim and capacity errors
  - title: "AWS: Free Tier plans"
    url: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html
    note: Credits, the six month Free plan and account closure
  - title: "Google Cloud: Free cloud features"
    url: https://docs.cloud.google.com/free/docs/free-cloud-features
    note: US$300 for 90 days and the e2-micro free tier
  - title: "Azure: Account options"
    url: https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account
    note: The 30 day trial and 12 month free amounts
  - title: "GitHub: Codespaces billing"
    url: https://docs.github.com/en/billing/concepts/product-billing/github-codespaces
    note: Included hours and storage, and blocking without a payment method
  - title: "Docker forum: Play with Docker is deprecated"
    url: https://forums.docker.com/t/play-with-docker-is-deprecated-and-will-be-unavailable-starting-march-1-2026-learn-about-alternatives/151177
    note: The browser playground ended in 2026
---
"Free" covers three different things: a trial that ends, a small allowance that lasts, and an allowance that can turn into a bill. Know which one you are on before you create the first resource.

```predict
q: An old blog post says Oracle gives 4 Arm cores and 24 GB free for ever. What do Oracle's documents say at the end of 2026 for a free account?
options: ["Still 4 cores and 24 GB", "2 OCPUs and 12 GB", "Only the two 1 GB AMD machines", "Nothing, the offer ended"]
answer: 1
why: The documented allowance is 1,500 OCPU hours and 9,000 GB hours a month, which Oracle describes as 2 OCPUs and 12 GB for Always Free accounts.
```

## What is on offer

| Offer | What you get | The catch |
|---|---|---|
| Oracle Always Free | Arm: 2 OCPUs and 12 GB as one or two machines. Two 1 GB AMD machines. 200 GB of block storage, 10 TB a month outbound | Idle machines may be reclaimed. "Out of host capacity" happens |
| AWS Free plan | US$100 at sign up, up to US$100 more for activities | Ends after six months or when credits run out |
| Google Cloud | US$300 for 90 days. One e2-micro a month in three US regions | An e2-micro is very small |
| Azure | US$200 for 30 days, some services free for 12 months | The trial clock is short |
| GitHub Codespaces | 120 core hours and 15 GB a month on a free personal account | About 60 hours on 2 cores. Blocked when used up if no card is on file |

Play with Docker, which many older guides recommend, was shut down from 1 March 2026.

Oracle counts a machine as idle when, over seven days, CPU at the 95th percentile and network use stay under 20%, and for Arm machines memory too. A lab that sleeps all week fits that description. Keep your configuration in Git and treat the machine as disposable.

## What each is for

- **Codespaces** for an evening with kind or k3d when your laptop is weak.
- **Oracle** for something that stays up: a small [public front door](/learn/home-lab/join-a-cheap-server) or a second K3s site.
- **Trial credits** for the one thing you cannot build at home: a managed cluster, a cloud load balancer, workload identity. Plan the exercises first, then start the clock.

## Leave nothing behind

1. Choose the plan that cannot charge you, where one exists, such as the AWS Free plan.
2. Set a budget alert at a tiny amount before you create anything. It warns; it does not stop spending.
3. Create resources with code, and end every session by destroying them: `tofu destroy`.
4. Then look by hand for leftovers: disks, snapshots, public addresses, load balancers, NAT gateways. They are billed [separately from the machine](/learn/cost/the-waste-sweep).
5. Turn on multi-factor sign in, and never commit a cloud key. A leaked key spends your money, not the thief's.
6. Tag everything `lab=true` with a date, so that anything old is obviously safe to remove.

Suppose you forget a machine that costs US$0.05 an hour. Over a 730 hour month that is US$36.50, which in a year is more than [a used mini PC](/learn/home-lab/one-mini-pc) costs.

```size
small: "No budget and no card: Codespaces, and your laptop. You cannot be billed."
medium: "A card but little money: one Oracle Always Free machine for the always-on part, with backups kept elsewhere."
large: "A few thousand rupees or US$30 a month: keep the free items, and spend on short sessions of managed services that you destroy the same day."
```

Small, medium and large here mean your budget or need.

## Where it still bites

Free offers change. Oracle's documented Arm allowance is half of what many guides still quote, so check the provider's page, not a video. Free accounts can also be refused at sign up or closed, and support will be slow. Nothing you cannot afford to lose should live only there.

## When to ignore this

If a student programme or your employer gives you a sandbox account with a spending cap, use it. And if the point of your lab is hardware, disks or networks, a cloud machine hides exactly the layer you came to see.
