# rundev

Practise on a real Kubernetes cluster that you can throw away. `rundev` creates one with
[kind](https://kind.sigs.k8s.io/), breaks something in it, and checks your repair.

You need Docker with about 4 GB of memory, `kind`, `kubectl` and Go 1.25 or newer.

```bash
git clone https://github.com/twilighty-abhi/running-Dev.git
cd running-Dev/companion && go build -o rundev .
```

```
./rundev up              # a few minutes the first time
./rundev list
./rundev start no-answer
./rundev shell           # prints the line that points kubectl at the practice cluster
./rundev check
./rundev hint
./rundev down            # deletes the cluster
```

## What it will not do

- **Touch your other clusters.** It writes its own kubeconfig to `~/.running-dev/`, passes that file and the context
  `kind-running-dev` to every `kubectl` call, and ignores your `KUBECONFIG`.
- **Open a port or send anything anywhere.** It has no server and no telemetry. Docker downloads the images it needs.
- **Judge how you fixed it.** Checks look at the result, such as "the client gets an answer", not at the commands you typed.

## Add an exercise

Create `exercises/<name>/exercise.json` and `manifests.yaml`, with a `solution`. Then prove that it starts broken and that the
solution fixes it:

```bash
go test ./...
./rundev up && RUNDEV_CLUSTER=1 ONLY=<name> go test -run Cluster -v -timeout 10m ./...
```

Manifests carry no namespace: everything goes into `shop`, which is deleted before each exercise.
