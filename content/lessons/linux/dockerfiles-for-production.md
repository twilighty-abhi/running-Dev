---
title: Five Dockerfile lines decide how your service fails
summary: Review a Dockerfile for the mistakes that reach production, in the user, the base, the start command, caches and secrets.
level: operate
minutes: 9
verified: 2026-12-31
applies: BuildKit, Docker Engine 29, Kubernetes 1.38
terms: [non-root, runAsNonRoot, exec form, cache mount, build secret, distroless]
models: [smallest-version]
check:
  - q: A pod sets runAsNonRoot to true and the image ends with USER app. The pod does not start. Why?
    options: ["The kubelet cannot tell from a user name that it is not root", "Named users are forbidden in images", "runAsNonRoot needs a privileged pod", "The user has no home directory"]
    answer: 0
    why: The kubelet checks a number. Write USER 10001 and it can verify that the process is not UID 0.
  - q: A build needs a token to fetch a private package. Which way keeps it out of the image?
    options: ["ARG TOKEN, then unset it", "ENV TOKEN, then a later ENV TOKEN=", "RUN --mount=type=secret", "COPY the token file, then RUN rm it"]
    answer: 2
    why: Build arguments, environment variables and copied files all persist in the image or its history. A secret mount exists only while that one step runs.
  - q: An entrypoint script sets some variables and then starts the server with ./server. The server never receives SIGTERM. What is the smallest fix?
    options: ["Raise the grace period", "Start it with exec ./server", "Add a HEALTHCHECK", "Run the container as root"]
    answer: 1
    why: exec replaces the shell with the server, so the server becomes PID 1 and gets the signal. A longer grace period only delays the SIGKILL.
sources:
  - title: "Docker: Dockerfile reference"
    url: https://docs.docker.com/reference/dockerfile/
    note: Shell and exec forms, mounts, STOPSIGNAL
  - title: "Docker: Building best practices"
    url: https://docs.docker.com/build/building/best-practices/
    note: Pinning base images, apt-get in one step, .dockerignore
  - title: "Docker: Build secrets"
    url: https://docs.docker.com/build/building/secrets/
    note: Why ARG and ENV are wrong for secrets, and secret mounts
  - title: "Kubernetes source: kubelet runAsNonRoot check"
    url: https://github.com/kubernetes/kubernetes/blob/master/pkg/kubelet/kuberuntime/security_context_others.go
    note: A non-numeric user cannot be verified
  - title: "Kubernetes: Images"
    url: https://kubernetes.io/docs/concepts/containers/images/
    note: Digest references
---
Most Dockerfiles work on the first try, which is why their faults are found later: at the next rebuild, the next deploy or the next audit. Review for those moments, not for whether it builds.

```predict
q: A Dockerfile ends with CMD npm start. The pod is deleted. What most likely receives the SIGTERM as PID 1?
options: ["The application's own code", "A shell or a package manager wrapper", "Nothing, the pod is killed at once"]
answer: 1
why: The shell form runs the command under a shell, and npm adds another layer. Whether your code ever hears the signal depends on every process in between passing it on.
```

## A file you can copy

```dockerfile
# syntax=docker/dockerfile:1
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=secret,id=npmrc,target=/root/.npmrc \
    npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER 10001
ENTRYPOINT ["node", "dist/server.js"]
```

Build it with `docker build --secret id=npmrc,src=$HOME/.npmrc .`.

## The five lines

**`FROM`: pin it.** A tag moves, so today's rebuild may be a different program from last week's. In a real repository write `node:24-slim@sha256:…` and let a bot propose new digests. Pinning without updating freezes your vulnerabilities, so do both or neither.

**`RUN`: keep secrets and caches out.** A cache mount keeps downloaded packages between builds without putting them in the image. A secret mount exposes a file to one step. `ARG` and `ENV` secrets persist, and so does a file you copy and later delete ([why](/learn/linux/images-and-layers)).

**`COPY`: order it.** Manifests first, then install, then source.

**`USER`: a number.** Root in a container is root on the shared kernel unless user namespaces remap it. Kubernetes can refuse root with `runAsNonRoot`, but only if it can check, and it cannot check a name.

**`ENTRYPOINT`: exec form.** The JSON array form runs your program directly. The plain string form runs it under `/bin/sh -c`, which does not pass signals on. If you need a wrapper script, end it with `exec "$@"`.

```bash
#!/bin/sh
set -eu
export DATABASE_URL="$(cat /run/secrets/database-url)"
exec "$@"
```

## The base image trade

| Base | You get | You pay |
|---|---|---|
| Full distribution | Every tool | Size and a long list of findings |
| Slim | A shell and a package manager, less of the rest | Some findings |
| Alpine | Very small | A different C library and [DNS behaviour](/learn/linux/dns-in-containers) |
| Distroless or scratch | Little to attack | No shell, so you debug from outside |

Good engineers disagree about distroless. Pick it when your team already knows how to use a [debug container](/learn/linux/debug-live-systems). Until then a slim image that someone can debug at night is the safer choice.

## Things that do not work as hoped

Kubernetes ignores `HEALTHCHECK` and uses the probes in the pod spec. `EXPOSE` documents a port and opens nothing. An image built on an Arm laptop fails on x86 nodes with `exec format error` unless you build for the target platform.

```size
small: Numeric user, exec form, a lockfile, and no secrets in the image. That is an afternoon.
medium: Add pinned digests with automated updates, cache mounts in CI, a linter and an image scanner that fails the build on fixable critical findings.
large: Offer a few maintained base images and a paved build, sign what comes out, and enforce non-root and trusted registries at admission so that review does not carry the load.
```

## Where it still breaks

A cache mount lives on the builder. CI runners that are thrown away after each job start cold every time, so either keep the builder or export the cache to a registry.

Running as non-root breaks software that expects to write beside itself or bind a low port. Listen on 8080, and give it a writable volume for the paths it needs.

## When to skip it

For a one-off tool that runs on your laptop, none of this is worth the minutes. The moment the image goes to a shared registry, the secret and pinning rules apply.
