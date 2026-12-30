---
title: One used mini PC is the best first purchase for most people
summary: Buy a one-litre office PC, run Proxmox on it, and build a three node cluster from a template you can destroy and recreate.
level: design
minutes: 11
verified: 2026-12-31
applies: Proxmox VE 9.3, Talos 1.15, K3s 1.37
terms: [tier 2, mini PC, Proxmox, cloud-init, VM template, TinyMiniMicro]
models: [smallest-version, blast-radius]
check:
  - q: A seller offers a mini PC with 8 GB for ₹4,000 less than one with 16 GB. You plan to upgrade later. What is the risk?
    options: ["8 GB machines cannot run Linux", "Memory bought alone may now cost more than the difference", "The CPU will be slower", "Proxmox requires 16 GB to install"]
    answer: 1
    why: Loose memory rose sharply in price during 2026, while used business PCs are priced by lease cycles. Buy the memory inside the machine.
  - q: You run three etcd members in three VMs on one mini PC with one consumer SSD. What have you got?
    options: ["High availability against hardware failure", "A rehearsal of quorum that dies completely with the host or disk", "Protection against power cuts", "A faster control plane than one member"]
    answer: 1
    why: The members can fail one at a time in software, which is worth practising. They share the box, and three writers on one disk make it slower, not safer.
  - q: A Talos VM halts at boot complaining about the x86-64 microarchitecture level. What do you change?
    options: ["The VM CPU type, to host", "The disk size", "The network bridge", "The Kubernetes version"]
    answer: 0
    why: Talos needs x86-64-v2. A generic virtual CPU model such as kvm64 does not offer it, and host passes through what the real processor has.
sources:
  - title: "Proxmox VE: Cloud-Init support"
    url: https://pve.proxmox.com/wiki/Cloud-Init_Support
    note: qm commands for templates and clones
  - title: "Talos: System requirements"
    url: https://docs.siderolabs.com/talos/v1.15/getting-started/system-requirements
    note: x86-64-v2 and the Proxmox CPU type, minimum resources
  - title: "Peira Labs: The US$150 homelab (August 2026)"
    url: https://peira.dev/articles/150-dollar-homelab-used-mini-pc/
    note: Models to search for, prices, buying memory fitted
  - title: "etcd: Hardware recommendations"
    url: https://etcd.io/docs/v3.6/op-guide/hardware/
    note: etcd depends on fast disk writes
  - title: "ServeTheHome: Project TinyMiniMicro"
    url: https://www.servethehome.com/introducing-project-tinyminimicro-home-lab-revolution/
    note: Model by model reviews of this class of PC
---
Companies lease small office PCs in bulk and sell them a few years later. A six-core machine with 16 GB, about the size of a hardback book and close to silent, is the cheapest way to own something that behaves like a data centre.

```predict
q: On one 16 GB mini PC running Proxmox, how much of a Kubernetes cluster can you sensibly build?
options: ["One VM with one node only", "Three small control plane nodes that also run workloads", "Three control planes and ten workers", "None, Kubernetes needs real machines"]
answer: 1
why: Keep about 2 GB for the host and give three VMs 4 GB each, 14 GB in all. Talos and K3s both fit in that, with room for small applications.
```

## Shopping list

- Lenovo ThinkCentre Tiny M720q or M920q, HP EliteDesk 800 G4 Mini, or Dell OptiPlex 3060 Micro, with an i5-8500T or better.
- 16 GB and an SSD already fitted. 32 GB if the price step is small.
- The power adapter. Listings without one are the usual trap.
- A second disk, USB is fine, for backups.

In late December 2026 that was US$90 to 150 in the US, and ₹13,500 to ₹31,000 in India depending on tax, warranty and seller. Ask for the exact CPU model, a cleared BIOS password and a return window.

A new N150 box is the alternative: quieter on warranty worries and often with 2.5 GbE, but with four efficiency cores, sometimes one memory slot, and about ₹34,000 in India.

## Install and make a template

Update the firmware, enable VT-x and VT-d, set power on after AC loss, then install Proxmox VE from the ISO. [Set the no-subscription repository](/learn/home-lab/an-old-machine) and update.

One cloud image becomes a template, and every node is a clone of it. Run as root on the Proxmox host:

```bash
cd /root
wget https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img
qm create 9000 --name ubuntu-noble --memory 4096 --cores 2 --cpu host \
  --net0 virtio,bridge=vmbr0 --scsihw virtio-scsi-pci
qm set 9000 --scsi0 local-lvm:0,import-from=/root/noble-server-cloudimg-amd64.img
qm set 9000 --ide2 local-lvm:cloudinit --boot order=scsi0
qm set 9000 --serial0 socket --vga serial0
qm template 9000
```

Then three nodes, with your public key copied to the host:

```bash
for i in 1 2 3; do
  qm clone 9000 10$i --name k$i --full
  qm set 10$i --sshkey /root/lab.pub \
    --ipconfig0 ip=192.168.10.2$i/24,gw=192.168.10.1
  qm resize 10$i scsi0 +30G
  qm start 10$i
done
```

Keep addresses outside the router's DHCP range. Install K3s on them as in [three nodes](/learn/home-lab/three-nodes), or boot the Talos ISO in three empty VMs instead. For Talos the CPU type must be `host` or at least x86-64-v2.

Once the commands are familiar, put them in OpenTofu, so that the whole lab is [a plan and an apply](/learn/infrastructure/desired-state).

## What it lets you practise

[K3s from one server to three](/learn/clusters/k3s-from-one-node-to-ha), [kubeadm by hand](/learn/clusters/kubeadm-ha), [upgrades](/learn/clusters/upgrades) with snapshots to roll back to, [quorum](/labs/quorum), infrastructure as code against a real API, and whole-machine [backup and restore](/learn/home-lab/rebuild-it).

## The power sum

At 15 W average: 11 kWh a month, about ₹90 or US$1.90. Three years is roughly ₹3,200, a small part of the purchase.

```size
small: "About ₹15,000 or US$150: one used unit with 16 GB. Three K3s VMs, light add-ons."
medium: "About ₹30,000 or US$300: 32 GB, a second disk, Proxmox Backup Server elsewhere, and space for monitoring and a database."
large: "More money: do not buy a bigger single box. Buy two more like this one."
```

Small, medium and large here mean your budget or need.

## Where it goes wrong

- Filling all memory with VMs, so that the host swaps and everything looks broken at once.
- Treating VM snapshots on the same disk as backups.
- Running Ceph or replicated storage across three VMs on one SSD. All copies share one failure, and the writes triple.
- Reaching the Proxmox page on port 8006 through a router port forward.

## When to ignore this

If you must practise the death of a machine for real, one host cannot do it: go to three. If the laptop still fits your exercises, the mini PC can wait, and prices may be kinder later.
