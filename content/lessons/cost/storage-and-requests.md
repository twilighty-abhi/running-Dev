---
title: A colder storage class can raise your bill
summary: Choose classes and lifecycle rules by object size, lifetime and reads, and find the storage nobody is using.
level: design
minutes: 9
verified: 2026-12-31
applies: Amazon S3 and EBS, us-east-1 list prices, December 2026
terms: [object storage, storage class, lifecycle rule, minimum storage duration, retrieval fee, gp3, snapshot]
models: [numbers-before-opinions, one-way-door]
check:
  - q: A lifecycle rule moves files to a class with a 90 day minimum. The files are deleted after 20 days. What happens?
    options: ["You pay for 20 days at the cheap rate", "You are billed as if they stayed 90 days", "The delete is refused", "They move back to the standard class first"]
    answer: 1
    why: Early deletion is charged for the rest of the minimum duration. Cold classes are for data you will keep.
  - q: A bucket holds 500 million objects of 10 KB each. Why is moving them to Glacier Instant Retrieval a bad idea?
    options: ["The class cannot hold small files", "Each is billed as 128 KB and each move is a paid request", "Reads become impossible", "The data loses redundancy"]
    answer: 1
    why: Billed size would be nearly thirteen times the real size, and 500 million transitions cost about $10,000.
  - q: You delete the oldest of thirty daily snapshots and the storage charge barely moves. Why?
    options: ["Billing is monthly", "Later snapshots need its blocks", "Snapshots are free", "Deletion takes a year"]
    answer: 1
    why: Snapshots are incremental. Only blocks that no other snapshot needs are removed.
sources:
  - title: "AWS price list: Amazon S3, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/us-east-1/index.csv
    note: Storage, request, transition and retrieval prices
  - title: "Amazon S3: lifecycle transition considerations"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html
    note: The 128 KB default, per-object overhead and minimum durations
  - title: "Amazon S3: removing incomplete multipart uploads"
    url: https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpu-abort-incomplete-mpu-lifecycle-config.html
    note: The abort rule
  - title: "Canva Engineering: optimising S3 savings"
    url: https://www.canva.dev/blog/engineering/optimising-s3-savings/
    note: Object size decided which buckets to move, with their figures
  - title: "Amazon EBS: General Purpose SSD volumes"
    url: https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html
    note: gp2 and gp3 performance baselines
  - title: "Amazon EBS: deleting snapshots"
    url: https://docs.aws.amazon.com/ebs/latest/userguide/ebs-deleting-snapshot.html
    note: Why deleting a snapshot might not reduce cost
---
The price per gigabyte of a cold class looks like a fifth of standard, or less. That price comes with conditions: a minimum size billed, a minimum time billed, a fee to read and a fee to move. Data that does not fit the conditions costs more cold than hot.

```predict
q: You have 16 TB made of one billion 16 KB objects. Standard storage is $0.023 per GB-month, Glacier Instant Retrieval $0.004. What is the monthly storage charge after moving them all?
options: ["About $64", "About $370", "About $510", "About $2"]
answer: 2
why: Each object is billed as 128 KB, so 16 TB bills as 128 TB. 128,000 x $0.004 = $512, more than the $368 you paid before, and the move cost about $20,000.
```

## The sum before the rule

For that billion objects: 16,000 GB x $0.023 = $368 a month in standard. Cold, it bills as 128,000 GB, $512 a month, after 1,000,000 x $0.02 = $20,000 of transition requests. There is no payback, ever.

Since September 2024, lifecycle rules skip objects under 128 KB by default. Overrides and direct uploads to a cold class are still yours to get wrong. If you must archive small files, pack them into larger ones first.

| Class | $ per GB-month | Retrieval per GB | Billed at least |
|---|---|---|---|
| Standard | 0.023 | none | nothing |
| Standard-IA | 0.0125 | $0.01 | 30 days, 128 KB |
| Glacier Instant Retrieval | 0.004 | $0.03 | 90 days, 128 KB |
| Deep Archive | about 0.001 | by speed, hours | 180 days |

Canva did this sum across more than 230 PB. Moving all 300 billion objects would have cost over $6 million, so they started with buckets whose average object was 400 KB or more. They report saving about $300,000 a month.

When access is unknown, Intelligent-Tiering moves objects for you for a small monitoring fee, with no retrieval charge.

## Requests are a meter too

A PUT or LIST is $0.005 per 1,000 and a GET $0.0004 per 1,000. A job that writes one tiny file per event at 1,000 events a second makes 2.6 billion PUTs a month: $13,000, to store very little. Batch the writes.

Every bucket should also expire abandoned multipart uploads, which you pay for and cannot see in a normal listing. In Terraform or the console, add `AbortIncompleteMultipartUpload` after 7 days.

## Disks and snapshots

gp3 is $0.08 per GB-month and gp2 $0.10. gp3 includes 3,000 IOPS and 125 MiB/s. gp2 gives 3 IOPS per GiB and up to 250 MiB/s, so a large gp2 volume may be getting more than the gp3 baseline: provision the difference when you convert, or the saving arrives with a slowdown.

Snapshots are $0.05 per GB-month and incremental. Deleting one removes only blocks nothing else references, so clean-up saves less than the sizes suggest. The waste is usually whole chains for machines that no longer exist, with no expiry rule.

```size
small: One class. Add expiry for temporary files and the multipart rule. Set snapshot retention.
medium: Lifecycle rules per prefix, only where you know the size and read pattern. Convert gp2 to gp3 after checking performance.
large: Storage inventory and access logs, a payback sum per bucket before any transition, small objects compacted at write time.
```

## Where it still bites

A restore is when cold data gets read, all of it, at once. Price the retrieval and the hours before you put [backups](/learn/recovery/restore-arithmetic) there. And versioned buckets keep old copies until a rule expires them.

## When to ignore this lesson

Under a terabyte, the whole class question is worth a few dollars. Set expiry on junk and leave the rest in standard.
