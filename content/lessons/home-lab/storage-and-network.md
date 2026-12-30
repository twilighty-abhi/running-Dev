---
title: Spend on a backup, a UPS and a router before faster anything
summary: Add a NAS, VLANs, 2.5 GbE and battery power in the order that teaches and protects the most.
level: design
minutes: 11
verified: 2026-12-31
applies: Proxmox VE 9.3
terms: [tier 4, NAS, VLAN, 2.5 GbE, UPS, NUT, ZFS replication, Ceph, QDevice]
models: [replication-is-not-backup, blast-radius]
check:
  - q: Proxmox replicates a VM's disk to a second node every 15 minutes. The first node dies. What is true?
    options: ["Nothing is lost", "Up to about 15 minutes of writes may be lost", "The VM cannot start at all", "Ceph takes over"]
    answer: 1
    why: Replication copies snapshots on a schedule. Whatever was written after the last completed copy is on the dead disk.
  - q: Your UPS keeps the nodes running for ten minutes. The power is out for an hour. What should happen?
    options: ["The nodes run until the battery empties", "The nodes shut themselves down cleanly while charge remains", "The UPS is replaced", "The switch powers the nodes"]
    answer: 1
    why: A small UPS buys minutes, not hours. Its job is a clean shutdown, which needs software watching the battery and acting on it.
  - q: Backups live on the NAS, on the same shelf as the cluster. What is still missing?
    options: ["A faster switch", "A copy elsewhere, out of its reach", "A second NAS on the same shelf", "More replicas in the cluster"]
    answer: 1
    why: Theft, fire, a power surge or a script with admin rights reaches everything on the shelf. One copy has to be out of reach.
sources:
  - title: "Proxmox VE: Storage replication"
    url: https://pve.proxmox.com/pve-docs/chapter-pvesr.html
    note: Scheduled ZFS replication and the data loss window
  - title: "Proxmox VE: Cluster manager"
    url: https://pve.proxmox.com/pve-docs/chapter-pvecm.html
    note: Corosync latency, dedicated NIC, QDevice setup
  - title: "Proxmox VE: Deploy hyper-converged Ceph"
    url: https://pve.proxmox.com/pve-docs/chapter-pveceph.html
    note: Three identical servers and hardware guidance for Ceph
  - title: "Network UPS Tools: Features"
    url: https://networkupstools.org/features.html
    note: upsmon, shutting down several machines from one UPS
  - title: "Proxmox Backup Server: Installation"
    url: https://pbs.proxmox.com/docs/installation.html
    note: Installing it on its own hardware, and memory for ZFS
---
The exciting purchase is a faster network. The purchases that change what you can learn are a second place to keep data, a router that lets you write firewall rules, and a battery that tells the machines to shut down.

```predict
q: Your three node lab gets a NAS with two mirrored disks. You delete a database by mistake. What does the mirror do?
options: ["Restores the database", "Copies the deletion to both disks", "Keeps yesterday's version on the second disk", "Blocks the delete"]
answer: 1
why: A mirror protects against a dead disk. It repeats every write, including the destructive ones. Only a separate backup with history gets the data back.
```

## Buy in this order

| Step | Item | India | United States | Teaches |
|---|---|---|---|---|
| 1 | 4 TB drive or two, in a NAS or spare PC | ₹22,000 each | US$245 to 310 each | Backups, restores, NFS |
| 2 | UPS, 600 VA or larger | ₹3,900 | US$93 | Power failure, clean shutdown |
| 3 | A router you control | not checked | MikroTik hEX lists at US$60 | VLANs, firewalls, DNS |
| 4 | Managed switch | ₹2,700 gigabit, ₹10,600 for 5 ports of 2.5 GbE | US$70 for 2.5 GbE unmanaged | Segments, faster copies |

The 2.5 GbE switches in that price range may be unmanaged, so check for VLAN support before buying. Prices are [late December 2026](/learn/home-lab/choose-a-tier).

## Storage

TrueNAS on a spare PC, or a bought NAS, can serve NFS to the cluster and hold backups. Put Proxmox Backup Server on hardware separate from the hosts it protects. Buy CMR drives, not SMR, for ZFS or RAID.

Inside Proxmox there are two honest choices:

| | ZFS replication | Ceph |
|---|---|---|
| How | Copies snapshots to another node on a schedule | Writes to several nodes before answering |
| Needs | Two nodes and ZFS | At least three, ideally identical, and a fast separate network |
| Node dies | Writes since the last copy are lost | Acknowledged writes survive |

Start with replication. Run Ceph to learn it, on disks you can wipe, and expect it to be slow on small hardware. The same choice appears in [replicas and backups](/learn/recovery/replication-is-not-backup).

A two node Proxmox cluster cannot form a majority after losing one. A third vote can come from any small Linux box, such as a Pi:

```bash
apt install corosync-qnetd      # on the outside box
apt install corosync-qdevice    # on both cluster nodes
pvecm qdevice setup 192.168.10.30
```

## Network

Make four segments: home, lab, management and untrusted gadgets. Allow the lab to reach the internet, deny it the home network, and let only your own machine reach management. In Proxmox, tick "VLAN aware" on `vmbr0` and set the tag on each VM's network device.

Keep one switch port untagged on the management network and label it. You will lock yourself out at least once. See [firewalls and zones](/learn/networks/firewalls-and-zones).

## Battery

Connect the UPS by USB to one machine running Network UPS Tools, and let the others listen to it over the network. Put the router and switch on the battery too, or the "shut down" message has no path.

Then test it: pull the plug from the wall, watch every node stop cleanly, restore power and watch them return. An untested UPS is a heavy power strip.

## The power sum

Three PCs, a NAS with two disks, a router and a switch might average 150 W. That is 110 kWh a month: about ₹875 or US$19, or ₹10,500 a year. Measure it, then ask whether everything needs to run at night.

```size
small: "About ₹26,000 or US$350: one drive in an old PC for backups, and a UPS."
medium: "About ₹60,000 or US$800 on top of three nodes: mirrored NAS, router, managed switch, UPS."
large: "Over ₹1.5 lakh in all: add 2.5 GbE, a backup box apart from the NAS, and an off-site copy."
```

Small, medium and large here mean your budget or need.

## Where it still bites

One router, one internet line, one breaker. Drive prices rose sharply in 2026, so disks may cost more than the computers. And this tier often turns into the family's photo store, after which you cannot break it freely. Keep that data on one dull machine that is not part of the lab.

## When to ignore this

If your goal is delivery, Kubernetes or observability, none of this is needed. Object storage from a provider for backups and a small UPS cover the risk for far less.
