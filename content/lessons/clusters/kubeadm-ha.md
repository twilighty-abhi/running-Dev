---
title: Build an HA cluster by hand once, so you know what each step made
summary: Turn six machines into a highly available kubeadm cluster, and know which file or object every command created.
level: operate
minutes: 12
verified: 2026-12-31
applies: Kubernetes 1.38
terms: [kubeadm, certificate key, static pod, control plane endpoint, CNI, join token]
models: [follow-one-request, chestertons-fence]
check:
  - q: You join a third control plane node the next morning, using the command printed by kubeadm init. The certificate download fails. Why?
    options: ["The new node clock differs from the first node", "The uploaded certificates and key expired after two hours", "The pod network plugin has not been installed", "etcd is full and refuses to store another member"]
    answer: 1
    why: The kubeadm-certs Secret and its key live for two hours. Upload them again with the upload-certs phase and use the new key.
  - q: After kubeadm init, CoreDNS pods stay Pending and the node is NotReady. What is missing?
    options: ["A load balancer", "A pod network plugin", "A second control plane", "An ingress controller"]
    answer: 1
    why: kubeadm installs no network. The node becomes ready once a CNI plugin is in place.
  - q: Which of these files is the one that would let a thief mint new cluster identities?
    options: ["kubelet.conf on a worker", "The private key of the cluster CA", "The join command's CA hash", "The CoreDNS ConfigMap"]
    answer: 1
    why: Anyone holding ca.key can sign a certificate for any user or group. The hash is public by design and only lets a joiner check the server.
sources:
  - title: "Kubernetes: Creating highly available clusters with kubeadm"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/
    note: init and join commands, certificate upload and its two hour life
  - title: "Kubernetes: Installing kubeadm"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/
    note: Requirements, swap, package repository for 1.38
  - title: "Kubernetes: Container runtimes"
    url: https://kubernetes.io/docs/setup/production-environment/container-runtimes/
    note: IP forwarding and the systemd cgroup driver
  - title: "Kubernetes: Creating a cluster with kubeadm"
    url: https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/
    note: Kubeconfig files and pod network
  - title: "kube-vip: Static pods"
    url: https://kube-vip.io/docs/installation/static/
    note: Generating the manifest and the order of steps
  - title: "kube-vip issue 684"
    url: https://github.com/kube-vip/kube-vip/issues/684
    note: admin.conf permissions during init since 1.29
---
kubeadm does the fiddly part of a control plane in a few minutes, and that is the problem. It works, you do not know why, and a year later a certificate expires. Do it once slowly and note what appears after each command.

The layout: three control plane nodes with stacked etcd, three workers, and the name `k8s.tiffin.internal` for the API, resolving to 10.0.0.10.

```predict
q: How do the API server and etcd start on a new kubeadm node, when there is no API yet to schedule them?
options: ["kubeadm runs them as systemd services", "The kubelet reads pod files from a directory and runs them", "The scheduler places them first", "Docker Compose runs them"]
answer: 1
why: These are static pods. The kubelet watches /etc/kubernetes/manifests and runs what it finds, with no API server involved.
```

## Prepare all six machines

At least 2 GB of RAM, 2 CPUs on control plane nodes, a container runtime using the systemd cgroup driver, cgroup v2, and synchronised clocks. Kubernetes 1.38 refuses to start the kubelet on cgroup v1 by default.

```bash
sudo swapoff -a   # also remove swap from /etc/fstab
echo 'net.ipv4.ip_forward = 1' | sudo tee /etc/sysctl.d/k8s.conf
sudo sysctl --system
```

Then add the package repository for your minor version and pin what you install:

```bash
sudo mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.38/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
echo 'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.38/deb/ /' | sudo tee /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update && sudo apt-get install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl
```

## The address

With an external balancer, point it at port 6443 on the three nodes. With kube-vip, generate its static pod on the first node. Change the interface to yours:

```bash
export VIP=10.0.0.10 INTERFACE=ens160 KVVERSION=v1.3.3
sudo mkdir -p /etc/kubernetes/manifests
sudo ctr image pull ghcr.io/kube-vip/kube-vip:$KVVERSION
sudo ctr run --rm --net-host ghcr.io/kube-vip/kube-vip:$KVVERSION vip /kube-vip manifest pod \
  --interface $INTERFACE --address $VIP --controlplane --arp --leaderElection \
  | sudo tee /etc/kubernetes/manifests/kube-vip.yaml
# First node only, before init:
sudo sed -i 's#path: /etc/kubernetes/admin.conf#path: /etc/kubernetes/super-admin.conf#' \
  /etc/kubernetes/manifests/kube-vip.yaml
```

## The first node

```bash
sudo kubeadm init --control-plane-endpoint "k8s.tiffin.internal:6443" \
  --upload-certs --pod-network-cidr=10.244.0.0/16
```

This wrote certificate authorities under `/etc/kubernetes/pki`, kubeconfig files, static pod files for the API server, controller manager, scheduler and etcd, and a `kubeadm-config` ConfigMap. It installed CoreDNS and kube-proxy, and printed two join commands.

With kube-vip, put `admin.conf` back in its manifest afterwards. Then set up `kubectl` and install one network plugin from its own instructions, using the same pod range. Until then the node is `NotReady`.

```bash
mkdir -p $HOME/.kube && sudo cp /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown $(id -u):$(id -g) $HOME/.kube/config
```

## Join the rest

Join control planes one at a time, with your own values from the init output:

```text
sudo kubeadm join k8s.tiffin.internal:6443 --token <token> \
  --discovery-token-ca-cert-hash sha256:<hash> \
  --control-plane --certificate-key <key>
```

Each one downloads the shared CA keys, makes its own certificates, adds an etcd member and writes its static pods. If more than two hours passed, run `sudo kubeadm init phase upload-certs --upload-certs` on the first node for a new key. Copy the kube-vip manifest, with `admin.conf`, to the other two after they join.

Workers use the same command without the last line. A fresh token and command come from `kubeadm token create --print-join-command`.

## Verify

```bash
kubectl get nodes -o wide
kubectl -n kube-system rollout restart deployment coredns   # spread DNS off node one
sudo ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key member list -w table
```

`etcdctl` is not installed by these packages; get the release that matches your etcd. Then switch off one control plane node and confirm you can still create a Deployment.

```size
small: Do not run this for a small product. Do it in virtual machines to learn, and run K3s or a managed cluster for real.
medium: Put every step above in automation and a kubeadm config file in Git, so that the second cluster matches the first.
large: Use Cluster API or your distribution's lifecycle tool, which drive kubeadm for you. The knowledge is for when they fail halfway.
```

## Where it still bites

The result has no storage, no ingress, no metrics, no backups and no audit log. It has a year on its certificates. Treat the day you finish as day one, and go to [cluster readiness](/learn/clusters/cluster-readiness) before any customer does.

## When to ignore this

If your company runs a managed service only and you will never own a control plane, skim it for the vocabulary and spend the afternoon on upgrades instead.
