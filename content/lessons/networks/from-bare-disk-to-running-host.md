---
title: If you cannot reinstall a server without typing, you cannot replace it
summary: Choose between installers and images, boot machines over the network safely, and reach the point where a wipe is routine.
level: design
minutes: 10
verified: 2026-12-31
terms: [PXE, iPXE, image-based install, immutable OS, Talos, Proxmox, cloud-init, MAAS, provisioning]
models: [one-way-door, smallest-version]
check:
  - q: A machine chain loads iPXE over the network, and iPXE then loads iPXE again, for ever. Why?
    options: ["The TFTP server is too slow", "DHCP offers iPXE to iPXE again", "The target disk is too small", "Secure Boot is turned off"]
    answer: 1
    why: iPXE asks DHCP again. The server must recognise it and hand it a script, not the loader.
  - q: Why put network installation on its own isolated VLAN?
    options: ["It makes the downloads much faster", "Machines trust whoever answers first", "Network boot needs jumbo frames", "DHCP cannot share a subnet at all"]
    answer: 1
    why: Plain PXE has no authentication. Anyone who can answer first decides what your server runs.
  - q: What does an immutable operating system change about fixing a broken node?
    options: ["You edit files over SSH as before", "You change the source and roll it out", "Nodes built this way no longer fail", "You must reinstall the whole cluster"]
    answer: 1
    why: Hand edits are not possible or do not last, so every fix becomes a change that applies to the next node too.
sources:
  - title: "iPXE: Chainloading"
    url: https://ipxe.org/howto/chainloading
    note: Loading iPXE over PXE and breaking the boot loop
  - title: "Talos: What is Talos"
    url: https://docs.siderolabs.com/talos/v1.13/overview/what-is-talos
    note: API managed, immutable, minimal operating system for Kubernetes
  - title: "Proxmox VE: Automated installation"
    url: https://pve.proxmox.com/wiki/Automated_Installation
    note: Answer files, including over HTTP and network boot
  - title: "Metal3"
    url: https://metal3.io/
    note: Bare metal provisioning from Kubernetes using Ironic
---
The first server is installed by hand, from a USB stick, with choices nobody writes down. The fourth is "like the others", and it is not. When one dies, rebuilding it is archaeology.

The goal is plain: wipe any server and get it back from a repository, with nobody answering questions.

```predict
q: Which proves your provisioning works?
options: ["A runbook that was reviewed", "A running server installed with it last year", "Wiping a server today and watching it return", "A backup of its root disk"]
answer: 2
why: Installers, mirrors and firmware move underneath you. Only a recent rebuild shows that the path still works.
```

## Installer or image

| Way | How | Trade |
|---|---|---|
| Automated installer | Answer file drives a normal install | Flexible, slower, machines drift afterwards |
| Disk image | Write a prepared image, set identity at first boot | Fast and identical, you now build images |
| Immutable OS | Image plus configuration through an API | No drift, different debugging |

Proxmox VE installs unattended from an answer file, on the ISO or fetched over HTTP. **Talos** is a Linux built only to run Kubernetes: a read-only file system and an API in place of SSH. **cloud-init** does the last step on ordinary images: users, keys, network, first packages.

## Booting from nothing

**PXE** firmware asks DHCP for an address and a boot file, fetches it by TFTP and runs it. TFTP is slow, so the usual move is to load **iPXE**, which speaks HTTP and runs scripts.

```ini title="/etc/dnsmasq.d/provision.conf"
interface=prov0
dhcp-range=10.20.40.100,10.20.40.200,1h
enable-tftp
tftp-root=/srv/tftp
dhcp-userclass=set:ipxe,iPXE
dhcp-boot=tag:!ipxe,undionly.kpxe
dhcp-boot=tag:ipxe,http://10.20.40.1/boot.ipxe
```

The last three lines break the loop: plain firmware gets the loader, and iPXE gets a script. `undionly.kpxe` is for legacy BIOS; UEFI machines need the EFI build of iPXE and a rule that matches their architecture.

The provisioning network is privileged. Isolate it, serve only known hardware addresses, and never run a second DHCP server on a network people use.

## Close the loop with the controller

A tool can tell the [management controller](/learn/networks/buying-and-renting-servers) to boot from the network once and power on. That is what turns "reinstall" into one command. **MAAS** does this for mixed operating systems. **Metal3** does it from Kubernetes, using Ironic underneath. On rented servers, the provider's API and rescue system play the same part.

## What goes in Git

Image definition or answer file, per-host data (name, addresses, disk layout), and the steps after first boot. Secrets are fetched at boot with a short-lived credential, not baked into an image that sits on a web server.

Disk layout deserves care: select disks by serial or size, not by `/dev/sda`, or one day the installer wipes a data drive.

```size
small: One or two servers. A written runbook, an Ansible playbook, and one rehearsal on a spare or a VM.
medium: Unattended installer or images fetched over HTTP, host data in Git, rebuild one node each quarter.
large: Full network provisioning driven by an inventory, images released like software in waves, and dead hardware replaced by a ticket to plug in a box.
```

## Where it still bites

Firmware differs. The same model bought a year apart may boot differently. Pin BIOS settings and versions, and keep a note of each batch.

The provisioning server is a dependency of recovery. If it runs only as a virtual machine on the cluster it rebuilds, you cannot rebuild that cluster. See [rebuild from nothing](/learn/recovery/rebuild-from-nothing).

State does not come back with the operating system. A rebuilt node with an empty disk still needs its [data](/learn/recovery/backups-as-a-system).

## When to ignore this

With one machine you rarely touch, a network boot service costs more than it saves. Automate the configuration after install, and write down the install.
