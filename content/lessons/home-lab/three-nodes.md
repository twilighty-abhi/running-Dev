---
title: Three small machines teach the failure that one big one hides
summary: Build a highly available K3s or Talos cluster on three boxes, with an address that moves and services your network can reach.
level: design
minutes: 12
verified: 2026-12-31
applies: K3s 1.37, Talos 1.15, kube-vip 1.3, MetalLB 0.16
terms: [tier 3, high availability, embedded etcd, virtual IP, MetalLB, kube-vip, Talos]
models: [blast-radius, static-stability, count-the-pagers]
check:
  - q: Your three nodes each run at 70% of memory. One loses power. What happens to the pods on it?
    options: ["They all restart on the other two", "Some stay Pending, because the other two cannot hold them", "Kubernetes adds memory to the survivors", "They move back to the dead node"]
    answer: 1
    why: Two nodes would need 105% each. To survive a loss of one in three, keep requests under about two thirds of what each node can allocate.
  - q: All three nodes are servers. You point kubectl at node 1's address and node 1 dies. What happens?
    options: ["The cluster stops working", "The cluster works, but your kubectl cannot reach it", "etcd loses quorum", "Pods on nodes 2 and 3 restart"]
    answer: 1
    why: etcd still has two of three, so the cluster is healthy. Only your address died with the machine, which is why the API gets a virtual IP.
sources:
  - title: "K3s: High availability with embedded etcd"
    url: https://docs.k3s.io/datastore/ha-embedded
    note: Cluster init, joining servers, tls-san, odd numbers
  - title: "K3s: Networking services"
    url: https://docs.k3s.io/networking/networking-services
    note: The built in ServiceLB and Traefik, and disabling them
  - title: "kube-vip: DaemonSet installation"
    url: https://kube-vip.io/docs/installation/daemonset/
    note: Generating the manifest
  - title: "kube-vip: K3s usage"
    url: https://kube-vip.io/docs/usage/k3s/
    note: RBAC and the auto-deploy manifest directory
  - title: "MetalLB: Installation"
    url: https://metallb.io/installation/
    note: The native manifest and layer 2 mode
  - title: "Longhorn: Best practices"
    url: https://longhorn.io/docs/1.13.1/best-practices/
    note: Minimum recommended nodes, CPU and memory
  - title: "Talos: Virtual shared IP"
    url: https://docs.siderolabs.com/talos/v1.15/networking/vip
    note: The Layer2VIPConfig document and its requirements
  - title: "Talos: Enable workloads on control plane nodes"
    url: https://docs.siderolabs.com/talos/v1.15/deploy-and-manage-workloads/workers-on-controlplane
    note: Removing the control plane taint
---
On one machine, "high availability" is a word. On three you can pull a power cable and find out which of your assumptions were wrong: the address you hard coded, the volume that stayed behind, the spare memory you did not have.

Three is the smallest number that helps. etcd needs a majority, so three tolerate one loss and [two tolerate none](/learn/clusters/three-or-five).

```predict
q: You build three K3s servers and pull the power from one. Your app has one replica there with a local volume. What do users see?
options: ["Nothing, the cluster is highly available", "A short blip while the pod moves", "That app stays down until the node returns", "The whole cluster stops"]
answer: 2
why: The control plane survives, but the data is on the dead disk and nothing copied it. A highly available cluster does not make one replica highly available.
```

## Shopping list

| Item | India | United States |
|---|---|---|
| Three used one-litre PCs, 16 GB, SSD | ₹40,000 to 93,000 | US$270 to 450 |
| Gigabit switch, 8 ports | ₹2,700 | not checked |
| Cables and a power strip | a few hundred rupees | about US$20 |

Prices are [late December 2026 ranges](/learn/home-lab/choose-a-tier). Buy the same model three times: one set of firmware quirks and one spare power brick.

Before installing, write down a plan: three node addresses, one unused address for the API, and a small pool for services, all outside the DHCP range. Here they are `.21` to `.23`, `.40`, and `.50` to `.69` on `192.168.10.0/24`.

## Path one: K3s on Ubuntu or Debian

On the first node:

```bash
curl -sfL https://get.k3s.io | K3S_TOKEN=change-me sh -s - server \
  --cluster-init --tls-san=192.168.10.40 --disable=servicelb
```

On the second and third:

```bash
curl -sfL https://get.k3s.io | K3S_TOKEN=change-me sh -s - server \
  --server https://192.168.10.21:6443 \
  --tls-san=192.168.10.40 --disable=servicelb
```

Use a long random token, the same flags on every server, and keep the token somewhere outside the cluster: a restore needs it.

Then give the API its own address. On a workstation with Docker, generate the kube-vip manifest, using your real interface name:

```bash
curl -s https://kube-vip.io/manifests/rbac.yaml > kube-vip.yaml
echo "---" >> kube-vip.yaml
docker run --network host --rm ghcr.io/kube-vip/kube-vip:v1.3.3 \
  manifest daemonset --interface eno1 --address 192.168.10.40 \
  --inCluster --taint --controlplane --arp --leaderElection >> kube-vip.yaml
```

Copy it into `/var/lib/rancher/k3s/server/manifests/` on a server, where K3s applies it. Point your kubeconfig at `https://192.168.10.40:6443`.

For service addresses, install MetalLB and hand it the pool:

```bash
kubectl apply -f https://raw.githubusercontent.com/metallb/metallb/v0.16.2/config/manifests/metallb-native.yaml
```

```yaml kubernetes title="pool.yaml"
apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata: { name: lan, namespace: metallb-system }
spec:
  addresses: [192.168.10.50-192.168.10.69]
---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata: { name: lan, namespace: metallb-system }
spec:
  ipAddressPools: [lan]
```

## Path two: Talos

Talos has no SSH and no shell. You send it a configuration, and you replace a node rather than repair it. Boot all three from the Talos ISO, find the disk and network link names with `talosctl get disks --insecure -n <ip>` and `talosctl get links --insecure -n <ip>`, then write `cp.yaml`:

```yaml
apiVersion: v1alpha1
kind: Layer2VIPConfig
name: 192.168.10.40
link: enp0s31f6
---
apiVersion: v1alpha1
kind: KubeNodeConfig
taints:
  node-role.kubernetes.io/control-plane:
    $patch: delete
```

```bash
talosctl gen config lab https://192.168.10.40:6443 \
  --install-disk /dev/nvme0n1 --config-patch-control-plane @cp.yaml
for ip in 21 22 23; do
  talosctl apply-config --insecure -n 192.168.10.$ip --file controlplane.yaml
done
talosctl --talosconfig=./talosconfig config endpoints 192.168.10.21 192.168.10.22 192.168.10.23
talosctl --talosconfig=./talosconfig -n 192.168.10.21 bootstrap
talosctl --talosconfig=./talosconfig -n 192.168.10.21 kubeconfig
```

Run `bootstrap` once, on one node. The generated files hold the cluster's keys, so encrypt them before they go into Git.

## Now break it

Pull a cable and time each thing: the API address moving, the node turning `NotReady`, [pods being replaced](/learn/kubernetes/when-a-node-dies), and what never moves. Then drain a node and [upgrade](/learn/clusters/upgrades) it with traffic running. Then remove a node for good and add a fresh one.

For volumes that follow a pod, add Longhorn, which asks for three nodes with 4 vCPUs and 4 GiB each. It works for learning on 1 GbE. Do not take its speed there as a guide to anything.

## The power sum

Three boxes and a switch at 40 W: 29 kWh a month, about ₹235 or US$5.

```size
small: "About ₹45,000 or US$300: three used units with 16 GB. K3s, kube-vip, MetalLB, one app and a database."
medium: "About ₹70,000 or US$500: add a second SSD per node for replicated volumes, and monitoring."
large: "Over ₹1 lakh: move on to storage, backups and a UPS before you add a fourth node."
```

Small, medium and large here mean your budget or need.

## Where it still bites

The switch, the router and the wall socket are each still one. Layer 2 virtual addresses send all traffic for an address through one node, so they give failover, not load spreading. And the VIP depends on etcd: with quorum lost, reach a node's own port 6443 or the Talos API directly.

Common mistakes: one server and two workers called a cluster, nodes on Wi-Fi, addresses left to DHCP, and a monitoring stack that eats the room a survivor needs.

## When to ignore this

If you run Kubernetes on a managed service at work and never touch its control plane, three boxes teach a layer you may not need. Three virtual machines on [one host](/learn/home-lab/one-mini-pc) rehearse the commands for a third of the money.
