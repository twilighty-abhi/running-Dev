---
title: Anything a server fetches at boot can fail at the worst moment
summary: Decide what goes into the image, what is set at boot and what a configuration tool should manage, and keep the machines patched.
level: design
minutes: 9
verified: 2026-12-31
terms: [golden image, AMI, Packer, cloud-init, user data, Ansible, immutable infrastructure]
models: [static-stability, count-the-pagers]
check:
  - q: Your autoscaling group installs packages from the internet at boot. A traffic spike arrives while the package mirror is down. What happens?
    options: ["New servers are healthy but slower", "Scale-out fails when you most need capacity", "Old servers are removed", "Nothing, packages are cached"]
    answer: 1
    why: Every step at boot is a dependency of scaling and of replacing a dead machine. Put it in the image.
  - q: Where should a database password for a new server come from?
    options: ["The user data script", "A file in the image", "A secret store read with the machine's own identity", "An environment variable in the launch template"]
    answer: 2
    why: AWS says user data is not protected by authentication and software on the instance can read it. Images and templates are copied widely.
  - q: You moved to immutable images and stopped patching servers in place. When is a security fix live?
    options: ["When the fixed package is released", "When the new image is built", "When every instance has been replaced", "At the next reboot of each server"]
    answer: 2
    why: An image in a registry protects nobody. Rebuild and roll, and measure the age of the oldest running image.
sources:
  - title: "Packer: Introduction"
    url: https://developer.hashicorp.com/packer/docs/intro
    note: Building identical machine images from one configuration
  - title: "cloud-init: First boot determination"
    url: https://docs.cloud-init.io/en/latest/explanation/first_boot.html
    note: Per-instance configuration and how a captured image can be mistaken for a later boot
  - title: "AWS: Instance metadata and user data"
    url: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-metadata.html
    note: User data is not protected, so do not store secrets in it
  - title: "Ansible: Introduction to playbooks, desired state and idempotency"
    url: https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_intro.html
    note: Idempotent modules and the limits of that promise
---
A new server has to become your server. It can arrive that way, built from an image, or it can turn into it at boot, or a tool can log in afterwards and shape it. Each step you leave until later is a step that can fail when you are replacing a dead machine.

```predict
q: A custom image was captured from a server that had already run cloud-init. What is a risk on new instances started from it?
options: ["They refuse to boot from the image at all", "Setup for a new instance may be skipped", "They end up sharing one disk between them"]
answer: 1
why: cloud-init decides whether this is a first boot. Its documentation warns that captured images can be taken for a later boot. Follow your image tool's cleanup step, such as cloud-init clean.
```

## Three places to put work

| Stage | Good for | Cost |
|---|---|---|
| Bake into the image | OS packages, runtime, agents, hardening | A build pipeline, slower changes |
| Configure at boot | Identity: name, environment, where to register | Boot time, runtime dependencies |
| Manage after boot | Long-lived machines, network devices, ordered procedures | Drift, a tool with access to everything |

The rule of thumb: bake what is the same on every machine, and leave to boot only what differs.

Suppose installing at boot takes six minutes and booting a baked image takes 90 seconds. During a spike that difference is four and a half minutes of too little capacity, on every new machine.

## Keep the boot script short

```yaml title="user-data"
#cloud-config
write_files:
  - path: /etc/tiffin/env
    content: |
      TIFFIN_ENV=prod
      TIFFIN_ROLE=api
runcmd:
  - [systemctl, enable, --now, tiffin-api]
```

The package and the service file are already in the image. No secret is here: AWS states that user data is not protected, and that software on the instance can read it. Give the machine a role and let the app fetch secrets with it. Make a failed boot visible, with a health check that keeps the machine out of service and `cloud-init status --long` for whoever looks.

## Where Ansible fits

It is good at doing ordered things on machines that exist: drain, upgrade, restart, check, next. It also works inside an image build, so that one playbook serves both.

It is idempotent only as far as its tasks are. A module that manages a package or a file checks first. A `shell` task does whatever you wrote, every time. And a playbook that is run by hand, sometimes, against some hosts, leaves a fleet that no file describes. Run it on a schedule or from a pipeline, against all of them.

## Images need a calendar

```text
pinned base image -> Packer build -> boot test -> tag with version
   -> staging instances -> production instances, a few at a time
```

Pin the base image by ID and move it on purpose. Rebuild weekly, and on urgent fixes, even when nothing of yours changed, so that the path stays exercised. Watch the age of the oldest running image: it is your real patch level. [Nodes as cattle](/learn/clusters/nodes-as-cattle) applies this to cluster nodes.

With containers the same split holds one level up. The image carries the app, and the host under it should be as plain as possible.

```size
small: One server, one script or playbook in Git that builds it from a fresh OS. Run it on a new machine once to prove it works. Turn on automatic security updates.
medium: A weekly image build, instances replaced by rolling through the group, a short cloud-config, secrets from a store.
large: A pipeline per base image with tests and signing, a maximum image age enforced automatically, and an image-based operating system for cluster nodes.
```

## Where it still bites

Databases and anything with local data cannot be swapped out. They are patched in place, carefully, with a replica and a backup, and that is a configuration management job.

Images multiply. Five roles in three regions on two architectures is 30 artifacts to build and expire. Keep one base image and few variants.

## When to skip the image pipeline

If you run on a platform that takes a container or your code, the provider does this for you. If you have two long-lived servers, a playbook and patching are honest and enough.
