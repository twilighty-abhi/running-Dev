# Roadmap

## Where it stands

Version 0.9 has everything that was planned: 259 lessons in 18 parts, ten live incidents, fifteen real outages, seven games,
16 labs, stories, decisions, blueprints, capstones, a home lab guide and the `rundev` practice tool. `npm run check` prints the
current numbers.

## Before 1.0

1. **Review by people who run these systems.** Each part needs a read by an experienced operator who did not write it.
   This matters more than anything else on the list. See the
   [review issue](https://github.com/twilighty-abhi/running-Dev/issues/28).
2. **Commands on real machines.** The K3s, kubeadm, Talos and Proxmox steps were checked against documentation, and most
   were not run on physical hardware.
3. **Watching people learn with it.** Five to eight developers over two weeks. Do they come back without a reminder? Can
   they explain an idea a week later? The site has no tracking, so this has to be done by asking.
4. **Accessibility testing** with screen readers. An automated audit of 26 pages in light and dark finds nothing, and that
   catches only part of what people run into.

## After that

- More live incidents, so that the daily page repeats less often.
- Exercises for `rundev`: storage, upgrades, a lost control plane machine.
- Refreshing what went out of date. Every page carries the day it was checked, and `npm run check` warns when that is
  more than 300 days ago.

Work is tracked in [milestones](https://github.com/twilighty-abhi/running-Dev/milestones) and
[issues](https://github.com/twilighty-abhi/running-Dev/issues).
