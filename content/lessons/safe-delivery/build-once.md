---
title: Build once and ship the same bytes everywhere
summary: Promote one image by digest through every environment, and cache without letting the cache lie.
level: operate
minutes: 9
verified: 2026-12-31
applies: Docker Buildx, Kubernetes, GitHub Actions caching in 2026
terms: [digest, immutable artifact, reproducible build, hermetic build, promotion, cache poisoning, provenance]
models: [one-way-door, what-changed]
check:
  - q: Staging deploys api:1.4 on Monday. Production deploys api:1.4 on Thursday. What could be different?
    options: ["Nothing, the tag is the same", "The image itself", "Only the variables", "Only the pull time"]
    answer: 1
    why: A tag can be moved. It is a pointer that anyone with push rights can move. A digest is a hash of the content and cannot point at anything else.
  - q: A build step downloads the latest version of a tool from the internet. Why does that matter for caching?
    options: ["Downloads are too slow to be cached", "Something outside the cache key can change", "Caches refuse steps that use the network", "It only matters on the very first run"]
    answer: 1
    why: The cache returns a stored result when the declared inputs match. An input nobody declared can change while the key stays the same, so you get the old answer.
  - q: A workflow that runs untrusted code can write to the cache your release build reads. What is the risk?
    options: ["The release build gets slower", "Attacker files can end up in the release", "The cache fills up", "The workflow logs get longer"]
    answer: 1
    why: A restored cache is just files put back on disk. Whoever can write them can change what the release builds, and the source code shows nothing.
sources:
  - title: "Google SRE book: Release Engineering"
    url: https://sre.google/sre-book/release-engineering/
    note: Hermetic builds with versioned tools and no external services
  - title: "Kubernetes documentation: Images"
    url: https://kubernetes.io/docs/concepts/containers/images/
    note: Tags can move and digests cannot; deploying by digest
  - title: "Docker Docs: docker buildx build"
    url: https://docs.docker.com/reference/cli/docker/buildx/build/
    note: --metadata-file and the image digest it writes
  - title: "reproducible-builds.org: SOURCE_DATE_EPOCH"
    url: https://reproducible-builds.org/docs/source-date-epoch/
    note: Fixing timestamps in build output
  - title: "GitHub Docs: Dependency caching reference"
    url: https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
    note: Cache scope, eviction, and read-only access for low-trust triggers
  - title: "GitHub Changelog: Read-only Actions cache for untrusted triggers (26 June 2026)"
    url: https://github.blog/changelog/2026-06-26-read-only-actions-cache-for-untrusted-triggers/
    note: When the default changed and which triggers it covers
  - title: "SLSA 1.2: Build track levels"
    url: https://slsa.dev/spec/v1.2/build-track-basics
    note: What provenance levels claim
---
If staging and production each run their own build, you tested one program and shipped another. They are usually alike. "Usually" is what you find out about at night.

Build one image, name it by its content, and move that exact thing forward. Settings differ between environments. The bytes do not.

```predict
q: You rebuild from the same Git commit a week later, with `FROM node:24` and `npm install`. Is it the same image?
options: ["Yes, the commit fixes everything", "Yes, unless the Dockerfile changed", "Not necessarily, because inputs outside the commit can move", "No, but only the timestamps differ"]
answer: 2
why: The base tag may now point at a newer image and npm install may pick newer versions. The commit pinned your code and left the rest to the day you built.
```

## Name it by digest

A tag such as `1.4` can be moved to a different image. A digest is a hash of the content, so it always means the same bytes. Capture it when you build:

```bash
docker buildx build --push -t registry.example.com/tiffin/api:"$GIT_SHA" \
  --metadata-file meta.json .
DIGEST=$(jq -r '."containerimage.digest"' meta.json)
kubectl set image deployment/api api=registry.example.com/tiffin/api@"$DIGEST"
```

Promotion is now a record that digest `sha256:ab12...` passed staging and is wanted in production. Rolling back is writing the previous digest. Keep the commit hash as a tag too, so a person can get from a running container back to the source.

Set your registry's cleanup rules with this in mind. An image you might roll back to must not be deleted for being old.

## Pin what goes in

A **hermetic** build depends only on declared inputs: pinned base images, a lockfile, versioned tools. Google's release engineering rules require it, so that a fix built a month later uses the same compiler as the original.

A **reproducible** build goes further: the same inputs give bit-identical output. Timestamps are a common spoiler, and `SOURCE_DATE_EPOCH`, usually set to the commit time, tells tools which time to write. It does not fix every source of difference.

You need the first. The second is worth the effort when someone must verify independently that a binary came from a given source.

```dockerfile title="Dockerfile"
FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
CMD ["node", "server.js"]
```

`npm ci` installs what the lockfile says. Copying the lockfile first means a code edit does not reinstall everything. For real pinning, add the base image digest after the tag.

## Caches that do not lie

A cache stores a result under a key made from the inputs. It is correct only if the key covers every input. Hash the lockfile into the key, not the branch name.

A cache is also a way into your build: whatever it restores becomes files on disk. In June 2026 GitHub Actions made caches in the default branch's scope read-only for runs from triggers that outsiders can influence, such as `pull_request_target` and `issue_comment`. A workflow can override that with `cache-mode: write`. Treat such a line in review as you would a new secret.

For release builds, the careful choice is no restored cache at all. A few minutes is cheap next to shipping someone else's code. [Pipeline security](/learn/security/your-pipeline-is-production) goes further.

```size
small: Build in CI, push with the commit hash, deploy that. Never build on the production server.
medium: Deploy by digest, commit lockfiles, pin base images, and let a bot propose updates so that pinned does not become stale.
large: Generate signed provenance so a deploy step can check where an image was built. SLSA build level 2 means a hosted platform signs that record.
```

## Where it still bites

Front-end builds often bake the API address into the JavaScript at build time, which forces one build per environment. Serve that setting at run time instead.

A digest fixes the image, not the behaviour. Config, feature flags and data still differ between environments, and they need [their own careful path](/learn/safe-delivery/config-is-a-deploy).

Pinned dependencies do not patch themselves. Without scheduled rebuilds you will ship a known hole for months, very consistently.

Provenance says how something was built. It does not say the code is safe.

## When to ignore this lesson

A static site rebuilt from source on each push has little to gain from promotion. Scripts that run from a checkout have no artifact at all. Once something serves users and you have more than one place to run it, build once.
