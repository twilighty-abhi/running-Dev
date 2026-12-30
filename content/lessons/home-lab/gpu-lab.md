---
title: Rent a GPU until you use one most days
summary: Work out what fits, pick a card or a rental, pass it through to a VM and serve a model on Kubernetes.
level: design
minutes: 12
verified: 2026-12-31
applies: Proxmox VE 9.3, NVIDIA GPU Operator 26.7, K3s 1.37
terms: [tier 5, GPU, VRAM, passthrough, IOMMU, time-slicing, Ollama, vLLM]
models: [numbers-before-opinions, one-way-door]
check:
  - q: A GPU costs ₹27,000 and its host ₹40,000. You expect to use it three hours a week. What is the better first move?
    options: ["Buy both now before prices rise", "Rent by the hour until your use shows a pattern", "Buy two cards for headroom", "Buy a rack server"]
    answer: 1
    why: At about 150 hours a year, rental costs a few thousand rupees. The purchase would take many years to repay, and the card would be old by then.
  - q: You set time-slicing to 4 replicas on a 12 GB card. What does each pod get?
    options: ["3 GB of its own", "A turn on the whole card, with no memory or fault isolation", "A quarter of the cores, permanently", "Its own driver"]
    answer: 1
    why: Time-slicing only advertises one card several times. One pod can use all the memory and make the others fail.
  - q: You pass a GPU through to a VM. What do you give up?
    options: ["Snapshots of the host", "Live migration of that VM", "The network bridge", "Cloud-init"]
    answer: 1
    why: The VM holds a physical device that exists in one machine, so it cannot move while running.
sources:
  - title: "Proxmox VE wiki: PCI passthrough"
    url: https://pve.proxmox.com/wiki/PCI_Passthrough
    note: IOMMU checks, isolation groups, blacklisting, OVMF, no migration
  - title: "Proxmox VE: QEMU/KVM virtual machines"
    url: https://pve.proxmox.com/pve-docs/chapter-qm.html
    note: Binding devices to vfio-pci by ID
  - title: "K3s: Advanced options"
    url: https://docs.k3s.io/advanced
    note: NVIDIA container runtime and runtimeClassName
  - title: "NVIDIA GPU Operator: Getting started"
    url: https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/getting-started.html
    note: Helm installation
  - title: "NVIDIA GPU Operator: GPU sharing"
    url: https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/gpu-sharing.html
    note: Time-slicing configuration and the lack of isolation
  - title: "Ollama library: qwen3 8b"
    url: https://ollama.com/library/qwen3:8b
    note: 8.19 billion parameters, Q4_K_M, 5.2 GB
  - title: "Qwen3-8B model configuration"
    url: https://huggingface.co/Qwen/Qwen3-8B/raw/main/config.json
    note: Layers and key-value heads used in the memory sum
  - title: "Ollama: FAQ"
    url: https://docs.ollama.com/faq
    note: Listens on 127.0.0.1 port 11434 by default
  - title: "RunPod: Pricing"
    url: https://www.runpod.io/pricing
    note: Hourly rates for an RTX 3090 and 4090
  - title: "Can I Run Local: used GPU sales, 23 December 2026"
    url: https://dev.to/canirunlocal/used-gpu-prices-december-2026-what-12gb-16gb-and-24gb-cards-actually-sell-for-14a
    note: Used prices
---
A GPU is the easiest lab purchase to justify and the easiest to leave idle. Run a tiny model on your CPU first, rent a card for a weekend, and buy when your own log says you would have used one most days.

```predict
q: An 8 billion parameter model in 4-bit form is a 5.2 GB download. You want 8,000 tokens of context for four users at once. Does it fit in 12 GB?
options: ["Easily, with 6 GB spare", "Only just, or not at all", "No, the weights alone exceed 12 GB", "Context uses no GPU memory"]
answer: 1
why: Each token keeps about 144 KB of keys and values in this model, so four conversations of 8,192 tokens add about 4.8 GB. With the weights and some overhead that is close to 11 GB.
```

## The memory sum

For Qwen3-8B: 36 layers, 8 key-value heads of 128 numbers, keys and values, 2 bytes each.

```
per token = 2 x 36 x 8 x 128 x 2 bytes = 147,456 bytes
8,192 tokens x 4 conversations = 32,768 tokens = 4.8 GB
weights 5.2 GB + 4.8 GB + about 1 GB overhead = 11 GB
```

Halve the context and it is comfortable. [Will it fit](/learn/model-serving/will-it-fit) and the [fit lab](/labs/model-fit) go further.

## Which card

| Card | Memory | India, used | US, used median |
|---|---|---|---|
| RTX 3060 | 12 GB | ₹24,000 to 30,000 | US$357 |
| RTX 3090 | 24 GB | ₹80,000 to 1.2 lakh | US$1,700 |

The 3060 is the learner's card. Drivers, the operator, sharing and serving behave the same as on a card ten times the price. The 3090 is for people who already know their model needs 24 GB; many have worked hard, and draw about 350 W.

AMD and Intel sell cheaper memory and ask more of your patience with software.

The host is a desktop with a full x16 slot, 32 GB of memory and a good power supply, around 550 W for a 3060. A one-litre PC cannot take a normal card.

## Rent or buy

```
break-even hours = price you cannot resell / (rent per hour - your power per hour)
```

RunPod listed an RTX 3090 at US$0.50 an hour in December 2026. Suppose a 3090 box costs US$2,200 and draws 0.5 kW, US$0.085 an hour. Break-even is 2,200 / 0.415, about 5,300 hours. At ten hours a week that is ten years. Even with US$1,200 back at resale it is over four.

Buy if the card is busy most days, the data may not leave your house, or the hardware is what you want to learn. When you rent, stop the machine and remember that stored disks still bill. [Own or API](/learn/model-serving/own-gpu-or-api) does this sum per token.

## Passthrough on Proxmox

Enable VT-d or AMD IOMMU in firmware, then:

```bash
dmesg | grep -e DMAR -e IOMMU
pvesh get /nodes/$(hostname)/hardware/pci --pci-class-blacklist ""
lspci -nn | grep -i nvidia
```

The card and its audio function need their own IOMMU group. Give their IDs to `vfio-pci`, stop the host drivers loading, and reboot:

```bash
echo "options vfio-pci ids=10de:2504,10de:228e" > /etc/modprobe.d/vfio.conf
printf 'blacklist nouveau\nblacklist nvidia*\n' > /etc/modprobe.d/blacklist.conf
update-initramfs -u -k all && reboot
```

Use the IDs your own `lspci` printed. Create the VM with OVMF, machine type q35 and CPU type `host`, then add the PCI device in its hardware tab.

## Serving on Kubernetes

In the VM, install the NVIDIA driver and K3s. Then let the operator supply the toolkit and device plugin:

```bash
helm repo add nvidia https://helm.ngc.nvidia.com/nvidia && helm repo update
helm install --wait gpu-operator nvidia/gpu-operator \
  -n gpu-operator --create-namespace --version=v26.7.3 \
  --set driver.enabled=false
kubectl get pods -n gpu-operator
```

On K3s, check the operator's notes on the containerd paths, and give GPU pods `runtimeClassName: nvidia`. Start with Ollama, which listens only on localhost by default; keep it private. Move to vLLM when you want to study batching, concurrency and out-of-memory behaviour, as in [inside an LLM server](/learn/model-serving/inside-an-llm-server). [GPU sharing](/learn/model-serving/sharing-gpus) covers time-slicing.

## The power sum

A 3090 box that idles at 60 W and runs at 500 W four hours a day averages about 133 W: 97 kWh a month, ₹780 or US$17. Measure idle. A card left without a proper driver may not rest.

```size
small: "No GPU: llama.cpp or Ollama with a small model on your CPU."
medium: "US$20 or ₹2,000 a month: rent by the hour for planned sessions."
large: "₹70,000 or US$900: a used 3060 and host, if you will use it most days."
```

Small, medium and large here mean your budget or need.

## Where it still bites

A kernel update can break the driver, so pin and test. Some boards group the GPU with other devices and passthrough will not work cleanly. One card cannot show multi-GPU serving, and two "replicas" sharing it do not double throughput.

## When to ignore this

If your work consumes models through an API, learn gateways, limits and evals instead. None of them needs a GPU.
