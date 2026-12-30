---
title: ingress-nginx is retired, and there is no drop-in replacement
summary: Move to Gateway API or another controller without silently changing how requests are routed.
level: design
minutes: 9
verified: 2026-12-31
applies: Kubernetes 1.38, Gateway API 1.6
terms: [Ingress, Gateway API, HTTPRoute, GatewayClass, ingress-nginx, TLS]
models: [chestertons-fence, one-change-at-a-time]
check:
  - q: Your cluster still runs ingress-nginx and serves traffic normally. Why move?
    options: ["It stops working when the cluster upgrades", "Security flaws found in it will not be fixed", "The Ingress API has been removed", "Its images have been deleted"]
    answer: 1
    why: Retirement means no further releases. Existing installs keep running and artifacts stay available, which makes it easy to ignore until a vulnerability lands.
  - q: Which Gateway API object does an application team normally own?
    options: ["GatewayClass", "Gateway", "HTTPRoute", "The controller Deployment"]
    answer: 2
    why: The provider supplies the class, the cluster operator runs the Gateway with its listeners and certificates, and application teams attach routes.
  - q: A regex path worked for years on ingress-nginx and returns 404 on the new gateway for some clients. What is a likely reason?
    options: ["ingress-nginx matched by prefix and ignored case", "Gateways cannot route by path", "The new gateway caches 404s", "Regex needs a second Gateway"]
    answer: 0
    why: With regex enabled, ingress-nginx matched prefixes without regard to case. Several other proxies require a full, case sensitive match.
sources:
  - title: "Kubernetes blog: Ingress NGINX Retirement (November 2025)"
    url: https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/
    note: What stops in March 2026, what keeps working, how to check whether you run it
  - title: "Kubernetes: statement on the Ingress NGINX retirement (January 2026)"
    url: https://kubernetes.io/blog/2026/01/29/ingress-nginx-statement/
    note: No drop-in replacement, and roughly half of cloud native environments affected
  - title: "Kubernetes blog: Before you migrate from ingress-nginx"
    url: https://kubernetes.io/blog/2026/02/27/ingress-nginx-before-you-migrate/
    note: Regex matching and other behaviours that differ
  - title: "Kubernetes documentation: Gateway API"
    url: https://kubernetes.io/docs/concepts/services-networking/gateway/
    note: Roles and resource kinds
  - title: "Kubernetes documentation: Ingress"
    url: https://kubernetes.io/docs/concepts/services-networking/ingress/
    note: The Ingress API is frozen
---
The community controller that routed web traffic into a great many clusters stopped being maintained in March 2026. There are no more releases and no more security fixes. It still runs, which is the trap.

This is about **ingress-nginx**, the Kubernetes community project. It is not NGINX the web server, nor other controllers built on it. The Ingress API itself still works; it is frozen, and the project recommends Gateway API for new work.

```predict
q: You translate every Ingress into new routes with a tool, and all routes are accepted. What is still unproven?
options: ["Nothing, acceptance means equivalence", "That requests are matched and handled the same way", "That the YAML parses", "That the Services exist"]
answer: 1
why: Controllers differ in defaults and annotation behaviour. Accepted configuration says nothing about how a real path is matched.
```

## Check what you have

```bash
kubectl get pods --all-namespaces \
  --selector app.kubernetes.io/name=ingress-nginx
kubectl get ingress -A -o yaml | grep nginx.ingress.kubernetes.io/
```

The second list is your real migration. Plain host and path rules move easily. Annotations for rewrites, redirects, auth, body size, timeouts and raw snippets each need an equivalent, or a decision to drop them.

Why hurry? A controller reads configuration and faces the internet. In 2025 a flaw known as IngressNightmare, rated 9.8, let anything that could reach the controller's admission webhook run code in it, with access to every Secret. It was fixed then. The next one will not be.

## Gateway API splits the job

| Object | Usually owned by | Holds |
|---|---|---|
| GatewayClass | the provider | which controller |
| Gateway | platform team | listeners, ports, certificates |
| HTTPRoute | application team | hosts, paths, backends, weights |

```yaml kubernetes title="route.yaml"
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: web, namespace: tiffin }
spec:
  parentRefs:
    - { name: public, namespace: gateways }
  hostnames: [tiffin.example]
  rules:
    - backendRefs:
        - { name: web, port: 80, weight: 90 }
        - { name: web-next, port: 80, weight: 10 }
```

Weighted backends are part of the API, not an annotation. The Gateway decides which namespaces may attach routes, so one team cannot quietly take another's hostname. References across namespaces need a `ReferenceGrant`. The standard channel has grown to cover TLS, TCP and UDP routes; check which version your controller implements.

## Move without surprises

1. Pick an implementation your team or provider will run for years. Features vary.
2. Run it **beside** the old one, with its own address.
3. Translate. The `ingress2gateway` tool helps, and does not copy every annotation.
4. Replay real paths against both and compare status codes, redirects and headers.
5. Shift one hostname at a time with DNS or weights, keeping the old path for a way back.

Behaviour differs in small ways that matter. With regex turned on, ingress-nginx matched by prefix and ignored case, so a pattern written for three letters also matched any longer path starting with three letters. Several Envoy based gateways require a full, case sensitive match. Look for what your users rely on by accident.

```size
small: A handful of rules. Use your platform's load balancer or a supported controller and move in an afternoon.
medium: Inventory annotations, stand up the new gateway beside the old, and migrate host by host over a few weeks.
large: Treat it as a migration programme, with a translated and tested route per service, owners named, a date after which the old controller is removed.
```

## Where it still bites

Gateway API standardises the objects, not every feature. Timeouts, rate limits and authentication often live in implementation specific policy, so portability has edges. Upgrading the CRDs over experimental ones needs care; read the release notes of the version you move to.

## When to ignore it

If you are on a different, maintained Ingress controller and it does what you need, there is no deadline. Use Gateway API for the next new thing and migrate when you have a reason.
