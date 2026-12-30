---
title: Moving a byte can cost more than computing on it
summary: Trace where one request's bytes travel, price each hop, and remove the charges that buy you nothing.
level: diagnose
minutes: 9
verified: 2026-12-31
applies: AWS us-east-1 and Google Cloud list prices, December 2026
terms: [egress, cross-zone, NAT gateway, VPC endpoint, gateway endpoint, CDN]
models: [follow-one-request, numbers-before-opinions]
check:
  - q: Two services in different zones of one AWS region exchange 1 TB over private addresses. About what is billed?
    options: ["Nothing, it is one region", "About $10", "About $20", "About $90"]
    answer: 2
    why: AWS charges $0.01 per GB in each direction between zones, so 1,000 GB costs $10 out and $10 in.
  - q: Servers in private subnets read 10 TB a month from S3 in the same region through a NAT gateway. What is the cheapest fix?
    options: ["A second NAT gateway", "A gateway endpoint for S3", "A CDN in front of the bucket", "A savings plan"]
    answer: 1
    why: A gateway endpoint has no charge and takes S3 traffic off the NAT gateway, removing about $450 of processing fees.
  - q: A team wants all chatty services in one zone to save transfer fees. What should they say first?
    options: ["Which instance type they use", "What happens when that zone fails", "How large the images are", "Whether the traffic is encrypted"]
    answer: 1
    why: Zone affinity saves money by giving up spread. It is only a saving if failover still has capacity and a way to route.
sources:
  - title: "Amazon EC2 on-demand pricing: data transfer"
    url: https://aws.amazon.com/ec2/pricing/on-demand/
    note: Cross-zone charge in each direction, and free traffic to S3 in region
  - title: "AWS price list: AWS Data Transfer, us-east-1"
    url: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSDataTransfer/current/us-east-1/index.csv
    note: Internet egress tiers
  - title: "AWS PrivateLink: gateway endpoints"
    url: https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html
    note: No additional charge for gateway endpoints to S3 and DynamoDB
  - title: "Amazon ECR: VPC endpoints"
    url: https://docs.aws.amazon.com/AmazonECR/latest/userguide/vpc-endpoints.html
    note: Image layers are stored in S3
  - title: "Google Cloud: VPC network pricing"
    url: https://cloud.google.com/vpc/network-pricing
    note: Inter-zone and internet egress rates
  - title: "Grab Engineering: Zero traffic cost for Kafka consumers"
    url: https://engineering.grab.com/zero-traffic-cost
    note: Cross-zone traffic as half of the platform cost, the fix and its caveats
---
Inbound data is usually free. Outbound is not, and neither is much of what moves inside your own cloud. These charges surprise people because no one ordered them: they follow from where things were placed.

```predict
q: Private servers pull 5 TB of files a month from object storage in the same region, through a NAT gateway. What does the NAT processing cost?
options: ["Nothing, same region", "About $22", "About $225", "About $2,250"]
answer: 2
why: 5,000 GB x $0.045 = $225. The transfer to S3 is free, but the toll booth in the path is not.
```

## The price of each hop

AWS list prices, us-east-1:

| Path | Price |
|---|---|
| Internet in | free |
| Same zone, private address | free |
| Between zones | $0.01 per GB in each direction |
| Public or Elastic IP, even in one zone | $0.01 per GB in each direction |
| Through a NAT gateway | $0.045 per GB, plus $0.045 an hour |
| Out to the internet | $0.09 per GB for the first 10 TB, then less; 100 GB a month free |

Google Cloud charges $0.01 per GiB between zones, and $0.12 per GiB to the internet in North America on its premium tier for the first terabyte.

Follow one real request and add them up. That walk finds more than any dashboard, and the story "One request and its bill" does it step by step.

## The free route you forgot

Traffic to S3 and DynamoDB can use a **gateway endpoint**, which has no charge. Without one, a private server reaches them through the NAT gateway and pays per gigabyte.

```bash
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-0abc123 \
  --vpc-endpoint-type Gateway \
  --service-name com.amazonaws.us-east-1.s3 \
  --route-table-ids rtb-0def456
```

It adds a route to the tables you name, so list every private one. Existing connections to S3 can be cut briefly, and bucket policies that allow only your NAT address will start refusing. Check both first.

This also covers container image pulls from ECR, whose layers live in S3. Other services need an **interface endpoint**: $0.01 an hour per zone plus $0.01 per GB. Against NAT it saves $0.035 per GB and costs about $22 a month across three zones, so it pays above roughly 630 GB a month for that service.

## Traffic between zones

Zones are how you survive a failure, so some of this is insurance you should pay. The waste is chatter that buys nothing: a service calling a random replica in any zone, consumers reading from a far broker, uncompressed payloads.

Zone-aware routing and reading from the nearest replica fix that. Grab found cross-zone traffic was half the cost of its Kafka platform. Letting consumers read from the nearest replica cut that traffic by a quarter in three months, and added up to 500 ms of end-to-end latency, so latency-sensitive users stayed as they were.

## Out to the internet

Compress text, send less, and cache at a CDN. A response of 200 KB served 50 million times is 10 TB, about $900 at $0.09. The same response at 40 KB compressed is $180.

```size
small: Add the storage gateway endpoint, turn on compression, and ask whether you need a NAT gateway at all.
medium: Check flow logs for the top talkers once. Endpoints for the heavy services. A CDN for anything public and static.
large: Zone-aware routing with a failover plan, follower reads for busy streams, compression between services, and a negotiated egress rate.
```

## Where it still bites

One shared NAT gateway looks like a saving. It adds cross-zone charges for the other zones and takes their internet access with it when its zone fails. Zone affinity can overload one zone, so watch load per zone and keep a path to spill over.

## When to ignore this lesson

If transfer is 2% of the bill, leave the topology alone. Add the free endpoint, which takes ten minutes, and stop.
