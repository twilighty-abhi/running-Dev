---
title: Ship an image with nothing worth stealing and little to steal with
summary: Cut what is in your images, keep secrets out of every layer and keep the base patched.
level: operate
minutes: 8
verified: 2026-12-31
terms: [distroless, base image, image layer, hardened image, rootless]
models: [smallest-version, what-changed]
check:
  - q: A Dockerfile copies a credential, uses it and deletes it in a later instruction. Is it gone?
    options: ["Yes, the final filesystem does not contain it", "No, the earlier layer still holds it and anyone with the image can read it", "Yes, if the image is squashed by the registry", "Only if the file was small"]
    answer: 1
    why: Each instruction adds a layer. Deleting hides the file in the top view and leaves it in the one below.
  - q: A base image was pinned by digest a year ago and never changed. What have you got?
    options: ["A secure image, because nothing can alter it", "An image that updates itself", "A fixed set of every flaw found in it since", "A smaller image"]
    answer: 2
    why: A digest freezes the content, including what later turns out to be broken. Pinning needs automated updates.
  - q: What is the difference between a non-root container and a rootless runtime?
    options: ["Nothing, they are two names for the same setting", "Rootless images have no root directory in their filesystem", "Non-root applies to Windows nodes and rootless to Linux", "One is about the process; the other is about the runtime"]
    answer: 3
    why: One limits the application, the other limits what an escape from the runtime would get. They can be used together.
sources:
  - title: "Codecov: April 2021 post-mortem"
    url: https://about.codecov.io/apr-2021-post-mortem/
    note: A storage key read from an intermediate layer of a public image
  - title: "Codecov: Bash Uploader security update"
    url: https://about.codecov.io/security-update/
    note: Alterations from 31 January 2021, noticed on 1 April through a checksum
  - title: "Docker: Build secrets"
    url: https://docs.docker.com/build/building/secrets/
    note: Secret mounts, and why ARG and ENV keep secrets
  - title: "Docker: Building best practices"
    url: https://docs.docker.com/build/building/best-practices/
    note: Multi-stage builds, pinning base images and rebuilding often
  - title: "Kubernetes: Debug running pods"
    url: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
    note: Ephemeral containers for images without a shell
---
Everything in an image is something to patch, and something an intruder can use. A shell, a package manager and a download tool are conveniences for whoever gets in.

[The Dockerfile lesson](/learn/linux/dockerfiles-for-production) covers the file line by line. This one is about what the finished image gives away.

```predict
q: A company's public image contains no secrets in its final filesystem. Could an outsider still have found a credential in it?
options: ["Yes, in an earlier layer", "No, the final filesystem is what ships", "Only with access to the build server"]
answer: 0
why: This happened to Codecov. A key in an intermediate layer of their public image was extracted and used to alter a script that customers' CI jobs downloaded and ran.
```

## One layer can cost other people

Codecov's post-mortem says the attacker took a cloud storage key from an intermediate layer of its self-hosted Docker image, then used it to modify the Bash Uploader script. The altered script ran in customers' pipelines, where it could send their environment variables away. Alterations began on 31 January 2021 and were noticed on 1 April, when a customer's checksum did not match.

Three habits fall out of it. Pass build secrets as mounts, which leave nothing behind. Build in stages and copy only the results into the final image. And never pipe an unversioned script from the internet into a shell in CI without checking its hash, which is how the problem was eventually caught.

## Carry less

```dockerfile
# syntax=docker/dockerfile:1
FROM golang:1.26 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/app ./cmd/app

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/app /app
USER 65532
ENTRYPOINT ["/app"]
```

A static binary on a distroless base has no shell and no package manager. When you need to look inside, attach an ephemeral debug container with `kubectl debug` and leave the image alone. Pin both `FROM` lines by digest in your repository and let a bot bump them.

At run time, say it again where it is enforced:

```yaml title="securitycontext.yaml"
securityContext:
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: [ALL] }
  seccompProfile: { type: RuntimeDefault }
```

Two words get mixed up. **Non-root** is about the process inside the container. **Rootless** means the runtime itself runs without root on the host, which limits what an escape from the runtime would get. You can use both.

## Patching is a supply decision

An image does not get safer by waiting. Rebuild on a schedule, not only when code changes, so that base fixes arrive.

Your base image has a supplier, with their own patch speed, support window and licence terms. Hardened minimal catalogues are offered by several vendors, some free. Before you depend on one, find out how quickly they ship fixes, which versions stay supported, and what happens if the free tier changes.

The arithmetic for patch speed: if the base is rebuilt weekly and you redeploy fortnightly, a fix can take up to three weeks plus the supplier's own delay to reach production. Decide whether that is acceptable for the service holding payments.

```size
small: An official slim image, a numeric user, no secrets in layers, a monthly rebuild.
medium: Multi-stage builds, pinned digests with automated updates, a weekly rebuild and a scan that reports fixable findings.
large: A few maintained base images owned by one team, rebuilt automatically, with admission rules on user, privileges and registry, and a measured time from advisory to deployed fix.
```

## Where it still bites

Small images have fewer findings, partly because some scanners cannot see what is compiled into a binary. Your Go or Java dependencies are still yours. Scan the lockfile as well as the image.

A read-only filesystem and dropped capabilities break software that assumed otherwise. Test with them on from the first day; adding them later is a project.

## When to skip it

A build tool image used only in CI needs its tools. Keep secrets out of it and pin it, and do not spend a week making it minimal.
