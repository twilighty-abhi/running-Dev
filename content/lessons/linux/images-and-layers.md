---
title: Deleting a file in a later layer does not delete it
summary: Order, split and pin image layers so builds reuse their cache, pulls stay short and nothing you removed is still shipped.
level: operate
minutes: 8
verified: 2026-12-31
applies: Docker Engine 29, OCI images
terms: [layer, manifest, digest, build cache, multi-stage, overlayfs, copy-up, whiteout]
check:
  - q: A build copies a 50 MB private file into an image, uses it, and deletes it in the next RUN. What has been published?
    options: ["Nothing, the file was deleted", "The file, inside the earlier layer", "Only its file name", "A compressed copy that cannot be read"]
    answer: 1
    why: Each layer is stored and pulled as it was built. The delete only adds a marker that hides the file in the merged view.
  - q: Every one-line code change reinstalls all dependencies in CI. The Dockerfile starts with COPY . . and then installs. What fixes it?
    options: ["Copy the dependency manifest and install before copying the source", "Add more CPU to the builder", "Use a smaller base image", "Join every command into one long RUN step"]
    answer: 0
    why: A changed file invalidates the COPY step and everything after it. Put the slow, rarely changing work before the files that change.
  - q: Why deploy by digest and not by tag?
    options: ["Digests download faster", "A tag can be moved to other content, a digest cannot", "Tags are not allowed in Kubernetes", "Digests make images smaller"]
    answer: 1
    why: A digest is a hash of the content. Two nodes pulling the same digest get the same bytes, today and next month.
sources:
  - title: "OCI image specification: manifest"
    url: https://github.com/opencontainers/image-spec/blob/main/manifest.md
    note: An image is a config plus layers, each referenced by digest
  - title: "Docker: Building best practices"
    url: https://docs.docker.com/build/building/best-practices/
    note: Cache behaviour, multi-stage builds, pinning base images
  - title: "Docker: OverlayFS storage driver"
    url: https://docs.docker.com/engine/storage/drivers/overlayfs-driver/
    note: Layers as lower directories, copy-up and whiteouts
  - title: "Kubernetes: Images"
    url: https://kubernetes.io/docs/concepts/containers/images/
    note: Tags can move, digests cannot
---
An image is a stack of file archives and a small piece of JSON saying how to run them. Once you see it as a stack, the odd behaviour makes sense: why an image stays large after cleanup, why CI rebuilds everything, why a secret you removed is still there.

```predict
q: A Dockerfile writes a 50 MB file in one RUN and removes it in the next. How much smaller is the image than if it had never removed it?
options: ["50 MB smaller", "About 25 MB smaller", "Not smaller at all"]
answer: 2
why: The first layer still holds the 50 MB. The second layer records that the file is gone and adds a few kilobytes.
```

## The stack, measured

```dockerfile
FROM ubuntu:24.04
RUN dd if=/dev/urandom of=/secret.bin bs=1M count=50
RUN rm /secret.bin
```

`docker history` on the result:

```text
CREATED BY                                   SIZE
RUN /bin/sh -c rm /secret.bin                4.1kB
RUN /bin/sh -c dd if=/dev/urandom of=/se…    52.4MB
/bin/sh -c #(nop) ADD file:4083c8fc46a7…     110MB
```

`ls /secret.bin` in a container from this image says there is no such file. Anyone with the image can still unpack the middle layer and read it. A secret that reached a layer is published: rotate it.

## Digests all the way down

The manifest lists the config and each layer by digest, a hash of the content. A multi-platform image adds an index that points to one manifest per platform. A registry and a node can therefore skip any layer they already hold, and can check that what arrived is what was asked for.

A tag such as `v42` is a movable label. A digest such as `sha256:247d97…` is the content. [Build once](/learn/safe-delivery/build-once) and deploy that digest.

## How a container sees the layers

The runtime stacks the layers with OverlayFS: the image's directories below, read only, and one writable directory on top.

The first write to a file from the image copies the whole file up to the writable layer. Append one line to a 2 GB file and you copy 2 GB first. A delete leaves a marker, called a whiteout, that hides the lower file. `docker diff` shows what a running container has changed, which is a quick way to find the log file you did not know it was writing.

Databases and anything that writes much belong on a volume.

## Order for the cache

A step is reused only if the steps before it were, its instruction is unchanged and, for `COPY`, the files are unchanged. So order from what changes least to what changes most.

```dockerfile
FROM golang:1.25 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /app ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /app /app
ENTRYPOINT ["/app"]
```

A source change now reruns the last two build steps and skips the download. The second `FROM` is a multi-stage build: the compiler and sources stay behind, and only the binary ships. Add a `.dockerignore` so that `.git` and local files neither enter the image nor break the cache.

## Size against pull time

Smaller is good, but the number that matters is how long a fresh node waits. Layers a node already has cost nothing. A 900 MB base that every service shares may start faster than ten small bases that are all different.

Rough arithmetic: 1 GB at 100 MB/s is 10 seconds of download, before unpacking. If you add nodes to meet a traffic spike, those seconds are part of the spike.

```size
small: Use an official slim base and a multi-stage build. Spend no time shaving megabytes.
medium: Agree on one or two base images across services, pin them, and measure pull time on a cold node before optimising.
large: Run a registry mirror near the nodes, pre-pull the heavy shared layers, and consider lazy pulling where large images delay scale-out. It adds a running dependency on the registry.
```

## Where it bites

Caching cuts both ways. A cached `RUN apt-get update` stays as old as the day it was built. Put update and install in one instruction, and rebuild from scratch on a schedule so security fixes arrive.

Squashing everything into one layer does remove deleted files, and it also removes all sharing between images.

## When to ignore this

If you ship a few times a month to one machine that keeps its cache, a plain Dockerfile that is easy to read is worth more than a clever one. Fix order and secrets, then stop. [Dockerfiles for production](/learn/linux/dockerfiles-for-production) covers what to fix first.
