---
title: Buy the server for the part that will fail at night
summary: Choose memory, disks, network cards and remote management by what each protects, and compare renting with owning on the same sheet.
level: design
minutes: 10
verified: 2026-12-31
terms: [ECC, NVMe, power-loss protection, NIC, BMC, Redfish, IPMI, annualised failure rate, dedicated server, colocation]
models: [numbers-before-opinions, count-the-pagers]
check:
  - q: You run 100 drives with an annualised failure rate of 1.3%. How many failures should you plan for in a year?
    options: ["None", "About one or two", "About thirteen", "About 130"]
    answer: 1
    why: 100 x 1.3% is 1.3 a year on average. A bad batch can be much worse, so keep spares and do not buy every drive from one lot.
  - q: Why does power-loss protection on an SSD matter for a database?
    options: ["It keeps the server running in an outage", "Flushes are confirmed fast and stay safe", "It encrypts the data while it is at rest", "It raises the usable capacity of the drive"]
    answer: 1
    why: A database waits for each commit to be durable. A drive with stored energy can acknowledge safely from its buffer, and one without is slow or lying.
  - q: Where should a server's management controller be connected?
    options: ["To the public network, for emergencies", "To a separate management network with no route from the internet", "To the same VLAN as the application", "Nowhere, unplug it for safety"]
    answer: 1
    why: It can power the machine off and mount media, below the operating system. It needs to be reachable by you and by nobody else.
sources:
  - title: "Ceph: Hardware recommendations"
    url: https://docs.ceph.com/en/latest/start/hardware-recommendations/
    note: Enterprise drives with power-loss protection, and network speed against recovery time
  - title: "Backblaze: Drive Stats for Q3 2026"
    url: https://www.backblaze.com/blog/backblaze-drive-stats-for-q3-2026/
    note: 1.30% annualised failure rate over 369,682 drives
  - title: "CISA: Known Exploited Vulnerabilities catalogue"
    url: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
    note: CVE-2024-54085, a management controller authentication bypass, added 25 June 2025
  - title: "Hetzner: AX102 dedicated server"
    url: https://www.hetzner.com/dedicated-rootserver/ax102/
    note: 16 cores, 128 GB ECC, two 1.92 TB NVMe, EUR 259 a month and EUR 129 setup, excluding VAT
  - title: "Hetzner: Price adjustment effective 15 June 2026"
    url: https://www.hetzner.com/pressroom/standardization-and-price-adjustment-of-our-server-products/
    note: New orders repriced; servers already rented kept their price
---
A server specification usually argues about cores. Cores are rarely what wakes you. A silent memory error, a drive that stalls on every commit, or a hung machine with no way to reach it will.

Choose those three parts first, then spend what is left on speed.

```predict
q: A rented server stops answering SSH and ping. Which feature decides whether you fix it from home?
options: ["More memory in the box", "A console and power switch of its own", "A faster network card or two", "A second CPU in the other socket"]
answer: 1
why: When the operating system is gone, only something beside it can show what happened and restart it.
```

## What to insist on

**ECC memory** detects and corrects single-bit errors, and reports them. Without it, a flipped bit is written to disk as if it were true. For anything that holds data, take it, and alert on the corrected error count, because a rising count means a failing module.

**NVMe with power-loss protection.** A database, etcd, or a storage pool waits for writes to be durable. Data centre drives can acknowledge a flush fast and safely. Consumer drives often slow to a crawl under steady synchronous writes, whatever the box says. Ask for the model number and check the endurance rating.

**Network cards** in pairs if you can, and at least 10 GbE for storage. Rebuild traffic shares that link, and the longer a rebuild takes, the longer a second failure can hurt.

**CPU** by the workload: clock speed and cache for databases and builds, core count for many virtual machines. Check how your software is licensed before you buy cores.

**A management controller** (BMC, sold as iDRAC, iLO and others) with a console and virtual media. **Redfish** is its modern HTTPS interface; IPMI is the old one.

## The controller is a second computer

It survives a reinstall of the operating system. In June 2025 CISA added a bypass in AMI's MegaRAC controller firmware, CVE-2024-54085, to its list of vulnerabilities being exploited. Put controllers on the management VLAN, change default passwords, and patch their firmware like any other server.

## Take delivery like a release

```bash
sudo smartctl -a /dev/nvme0          # wear, media errors, hours used
sudo dmidecode -t memory | grep -i -E 'size|error correction'
sudo ethtool eth0 | grep -E 'Speed|Duplex'
```

Run a memory test and a full disk test before anything depends on the machine. Record serial numbers and warranty dates.

## Plan for failure as a number

Backblaze reports a 1.30% annualised failure rate across 369,682 drives in the third quarter of 2026. For 24 drives that is about one failure every three years on average. Power supplies, fans and boards fail too. The answer is a spare you already have and a design that runs without one machine.

## Rent or own

Renting a dedicated server gets you hardware, power, a network and somebody to swap parts. As one example, Hetzner lists a 16-core machine with 128 GB of ECC and two 1.92 TB NVMe drives at €259 a month plus €129 once, before tax. Prices for new orders rose on 15 June 2026, and memory has been expensive all year, so quote today and not from memory.

Owning means capital, a rack in somebody's building (**colocation**), power, transit, spares and your own hands or paid ones. It pays when you have many machines, steady load, unusual hardware or a rule that demands it. Run your numbers in [the cost lab](/labs/cloud-or-metal) and read [cloud or metal](/learn/networks/cloud-or-metal).

```size
small: Rent one machine with ECC and two drives. Keep the backup with a different company.
medium: Rent three identical machines with management access and 10 GbE between them, plus one you could use as a spare.
large: Standard server types bought in batches, spares on the shelf, firmware managed in bulk, and a refresh plan of four to six years.
```

## Where it still bites

Identical parts fail together. A firmware bug or a bad batch can take the matching drives in a mirror within days of each other.

Lead time is weeks when the market is tight. Order when you pass a line, such as two thirds full, not when you are full.

Cheap rented machines may offer ECC only on some models and no console without asking. Read the order page, and try the rescue system before you need it.

## When to skip it

If a managed service or a virtual machine meets the need, buy that. This lesson is for people who will be holding the failed part.
