---
title: A signature proves who built it, not that it is safe
summary: Know which question an SBOM, a VEX statement, provenance and a signature each answer, and verify them at the door.
level: design
minutes: 11
verified: 2026-12-31
applies: SLSA 1.2, CycloneDX 1.7, Kyverno ImageValidatingPolicy
terms: [SBOM, VEX, SLSA, Sigstore, cosign, provenance, attestation]
models: [make-it-visible, numbers-before-opinions]
check:
  - q: A critical flaw is announced in a logging library. Which record tells you which running services contain it?
    options: ["The signature on each image", "The build's provenance alone", "The latest scan of the main branch", "An SBOM for each image digest, joined to what is deployed"]
    answer: 3
    why: An SBOM lists contents, and the join with deployment data says what is running. The main branch shows what you would build next.
  - q: An admission rule requires images to be signed, with no rule about the signer. What does it stop?
    options: ["Only unsigned images, since anyone can sign their own", "Every image that your team did not build itself", "Images pulled from any registry but your own", "Images that contain known vulnerabilities"]
    answer: 0
    why: Keyless signing is open to anyone with an identity. The rule must name the expected issuer and workflow.
  - q: Malicious code enters a release job, and the job publishes with valid provenance. What does the provenance show?
    options: ["That the artifact is safe", "Accurately, which pipeline and source produced it", "That the signature is forged", "That the dependency list is complete"]
    answer: 1
    why: Provenance is a truthful record of how something was built. It does not judge the inputs.
sources:
  - title: "CISA and partners: 2026 Minimum Elements for an SBOM"
    url: https://www.ic3.gov/CSA/2026/260729.pdf
    note: July 2026 baseline, including component hashes, licences and generation context
  - title: "OpenVEX specification"
    url: https://github.com/openvex/spec/blob/main/OPENVEX-SPEC.md
    note: The four statuses and the required justification for not affected
  - title: "SLSA 1.2: Build track basics"
    url: https://slsa.dev/spec/v1.2/build-track-basics
    note: What Build levels 1 to 3 require and resist
  - title: "Sigstore documentation: Overview"
    url: https://docs.sigstore.dev/about/overview/
    note: Fulcio, Rekor, keyless signing and checking the expected identity
  - title: "GitHub documentation: Artifact attestations"
    url: https://docs.github.com/en/actions/concepts/security/artifact-attestations
    note: Attestations alone give SLSA Build level 2, must be verified, and are not a safety guarantee
  - title: "Kyverno: ImageValidatingPolicy"
    url: https://kyverno.io/docs/policy-types/image-validating-policy/
    note: Admission rules that name the signing identity
---
Supply chain tools produce four kinds of paper, and they get sold as one. They answer four different questions, and none of the questions is "is this code good?".

| Question | Record |
| --- | --- |
| What is inside? | SBOM, a software bill of materials |
| Does this known flaw affect it? | VEX, a statement of exploitability |
| How and where was it built? | Provenance |
| Is this the thing that party vouched for? | Signature |

```predict
q: Attackers get their code into a project's own release job, which then signs and publishes with provenance. A consumer checks the signature and the provenance. What do the checks say?
options: ["Invalid, because the code is malicious", "Missing, because attackers cannot produce provenance", "Valid, because the right pipeline really did build it"]
answer: 2
why: The checks verify origin. The TanStack releases of May 2026 were published through the project's own trusted identity.
```

## SBOM and VEX

Generate the SBOM when you build, from the resolved dependencies, and file it under the image **digest**. SPDX and CycloneDX are the two common formats. Guidance that CISA and partner agencies published in July 2026 adds fields such as a hash and a licence for each component, and how the SBOM was generated, because a list guessed later from a binary is weaker than one taken during the build.

The value is in the query. "Which running digests contain this library?" should take minutes. If nobody can run that query, the SBOM is a file kept for an auditor.

**VEX** records a supplier's verdict on a flaw: `not_affected`, `affected`, `fixed` or `under_investigation`. A `not_affected` statement must carry a reason. It saves every consumer from re-arguing the same finding, and it is only as good as its author.

## Provenance and SLSA

Provenance is a signed statement: this artifact digest came from this source, built by this platform, with these inputs. SLSA (Supply-chain Levels for Software Artifacts) grades how hard it is to fake.

| SLSA Build level | Requires | Resists |
| --- | --- | --- |
| 1 | Provenance exists | Mistakes. Easy to forge |
| 2 | Hosted build platform signs it | Tampering after the build |
| 3 | Hardened platform, runs isolated, signing key out of reach of build steps | Tampering during the build |

Version 1.2 added a separate Source track for how changes are reviewed and recorded.

## Signing without keys

Sigstore replaces a long-lived signing key with an identity. The build presents its OIDC token, the Fulcio certificate authority issues a certificate that lasts minutes, the artifact is signed, the event goes into the Rekor transparency log and the private key is thrown away.

The verifier then has to ask **signed by whom**. A check must name the issuer and the identity:

```yaml title="release.yml"
steps:
  - uses: docker/build-push-action@c3c9e263c25d99ce0380d002d59b67737d91b0dc # v7.4.0
    id: build
    with: { push: true, tags: "ghcr.io/tiffin/checkout:${{ github.sha }}" }
  - uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2
    with:
      subject-name: ghcr.io/tiffin/checkout
      subject-digest: ${{ steps.build.outputs.digest }}
      push-to-registry: true
```

The job needs `id-token: write`, `attestations: write` and `packages: write`, and a registry login before the build. Check the result with `gh attestation verify oci://ghcr.io/tiffin/checkout@sha256:… -R tiffin/checkout`.

## Verify at the door

A signature that nothing checks is decoration. Check where deployment happens, at admission in Kubernetes:

```yaml title="signed-by-our-release.yaml"
apiVersion: policies.kyverno.io/v1
kind: ImageValidatingPolicy
metadata: { name: signed-by-our-release }
spec:
  validationActions: [Audit]
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - { apiGroups: [""], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [pods] }
  matchImageReferences:
    - glob: "ghcr.io/tiffin/*"
  attestors:
    - name: release
      cosign:
        keyless:
          identities:
            - subject: https://github.com/tiffin/checkout/.github/workflows/release.yml@refs/heads/main
              issuer: https://token.actions.githubusercontent.com
  validations:
    - expression: >-
        images.containers.map(image, verifyImageSignatures(image, [attestors.release])).all(e, e > 0)
      message: image must be signed by the release workflow on main
```

This checks a signature made with cosign by that workflow. A GitHub attestation is a different record, verified as an attestation with its own policy fields, so match the check to what you produce. Start in `Audit` to find the unsigned images you forgot, then `Deny`. A verifier is a webhook, so read [admission without outages](/learn/kubernetes/admission-without-outages) before it can block your cluster, and keep an audited way to override it.

```size
small: Deploy by digest and keep the build log. Turn on your CI's built-in attestations if they are a few lines.
medium: SBOM and provenance for every release image, stored by digest, with a query you have run once for real. Verify in audit mode.
large: A shared build workflow that produces SLSA Build 3 provenance, enforced verification naming identities, and VEX published for what you ship to others.
```

## Where it still bites

Coverage gaps hide things. Vendored code, statically linked libraries and firmware may not appear in an SBOM. An empty result means "not listed", not "not there".

The verification tools are security code too, and need patching like anything else in the path.

## When to skip it

If you ship one service to your own servers, a lockfile and a digest answer most of these questions already. Invest when others consume your artifacts, when a customer asks, or when you have more images than anyone can remember.
