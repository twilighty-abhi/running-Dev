---
title: The computer in your drawer is a real server
summary: Turn an old laptop or desktop into a headless Linux or Proxmox box that survives a power cut and is safe to leave on.
level: operate
minutes: 9
verified: 2026-12-31
applies: Proxmox VE 9.3, K3s 1.37
terms: [tier 1, headless, old laptop, SSH keys, Raspberry Pi, single node]
models: [make-it-visible, blast-radius]
check:
  - q: Your old laptop server has run for a year, plugged in all the time. Which check can you not put off?
    options: ["Whether the screen still works", "Whether the battery is swelling", "Whether the CPU is the latest", "Whether Wi-Fi is faster than cable"]
    answer: 1
    why: A battery held full and warm for months can swell and become a fire risk. Look at it, and cap the charge or remove it where the machine allows.
  - q: You want to reach the box from outside your home. What is the sensible first choice?
    options: ["Forward port 22 on the router", "A private mesh VPN such as Tailscale, with nothing forwarded", "A public password login on a high port", "Expose the Proxmox web page through the router"]
    answer: 1
    why: A mesh VPN connects outwards, so nothing listens on the public internet. An open port is found by scanners within hours, whatever its number.
sources:
  - title: "Proxmox VE: Package repositories"
    url: https://pve.proxmox.com/wiki/Package_Repositories
    note: The no-subscription repository file and disabling the enterprise one
  - title: "K3s: Requirements"
    url: https://docs.k3s.io/installation/requirements
    note: Minimum hardware, Raspberry Pi cgroups, disks
  - title: "Tailscale: Install on Linux"
    url: https://tailscale.com/kb/1031/install-linux
    note: The install script and tailscale up
  - title: "Proxmox: Downloads"
    url: https://www.proxmox.com/en/downloads
    note: Current installer versions
---
An old laptop with 8 GB and an SSD will run a single-node cluster, a Git mirror and monitoring for your whole house. It teaches what a laptop cluster cannot: a real machine that boots, fills its disk and loses power.

```predict
q: The power goes out for an hour and returns. What must be true for your old desktop to come back without you?
options: ["Nothing, computers always restart", "Firmware set to power on, services set to start", "A larger SSD", "A Kubernetes operator"]
answer: 1
why: Many desktops stay off after power returns unless the firmware is told otherwise, and a service started by hand does not start itself.
```

## Shopping list

- A 64-bit computer you own, ideally with 8 GB or more.
- A 240 to 500 GB SSD if it still has a spinning disk. This is usually the only purchase.
- A network cable. Do not run a server on Wi-Fi.
- A USB stick for the installer.

A Raspberry Pi works too, but at late 2026 prices an 8 GB board costs more than many [used PCs](/learn/home-lab/choose-a-tier). If you have one, keep the database off the SD card, and add `cgroup_memory=1 cgroup_enable=memory` to `/boot/firmware/cmdline.txt` before installing K3s.

## Pick the system

**Debian or Ubuntu Server** if you want to learn Linux and run one K3s node. **Proxmox VE** if you want to create and destroy virtual machines, and the machine has 8 GB or more and hardware virtualisation.

## Set it up

1. Copy anything you want off the machine. The installer wipes the disk.
2. In the firmware, turn on virtualisation and "restore on AC power loss".
3. Install with no desktop. Give it a DHCP reservation on your router, so its address never changes.
4. Set up SSH keys, then turn passwords off:

```bash
ssh-copy-id asha@192.168.10.11
ssh asha@192.168.10.11
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/10-keys.conf
sudo systemctl reload ssh
```

Test a second login before you close the first.

5. On a laptop, stop the lid from suspending it:

```bash
sudo mkdir -p /etc/systemd/logind.conf.d
printf '[Login]\nHandleLidSwitch=ignore\nHandleLidSwitchExternalPower=ignore\n' |
  sudo tee /etc/systemd/logind.conf.d/lid.conf
sudo systemctl restart systemd-logind
```

6. Add private remote access and a cluster:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
curl -sfL https://get.k3s.io | sh -
sudo k3s kubectl get nodes
```

Piping a script into a shell trusts its author. Both projects also publish packages or binaries if you would rather not.

On Proxmox without a subscription, add `Enabled: no` to `/etc/apt/sources.list.d/pve-enterprise.sources`, then create `/etc/apt/sources.list.d/proxmox.sources`:

```
Types: deb
URIs: http://download.proxmox.com/debian/pve
Suites: trixie
Components: pve-no-subscription
Signed-By: /usr/share/keyrings/proxmox-archive-keyring.gpg
```

## What it lets you practise

[systemd and shutdown](/learn/linux/pid-1-and-graceful-shutdown), [the first sixty seconds](/learn/linux/first-sixty-seconds) on a sick host, [disks filling up](/learn/linux/limits-you-forget), [GitOps](/learn/safe-delivery/gitops), real [certificates](/learn/home-lab/the-lab-stack) and [restoring a backup](/learn/home-lab/rebuild-it) to a second disk.

## The power sum

Suppose the laptop averages 12 W. That is 8.8 kWh a month, about ₹70. An old tower averaging 60 W is 44 kWh, about ₹350 or US$7.50. The yearly difference, about ₹3,400, is a fair slice of a used mini PC. Measure before you keep the tower.

```size
small: "Nothing to spend: Debian and single-node K3s on what you have."
medium: "About ₹3,000 or US$40: add an SSD, or memory if the machine takes it."
large: "More than that on a ten year old computer is poor value. Save it for one used mini PC."
```

Small, medium and large here mean your budget or need.

## Where it goes wrong

- An SD card or tired spinning disk under a database. etcd in particular suffers on slow writes.
- No backup, "because it is only a lab", until the lab holds your notes.
- Forwarding SSH from the router.
- Mixing family services with experiments on the one box you keep breaking.

## When to skip this tier

If the old machine has 4 GB, a dying disk or draws as much as a heater, recycle it. And if what you need is several machines failing independently, one box of any age cannot give you that.
