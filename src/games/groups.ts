/** Four by four: sixteen words, four hidden groups. */
export interface Puzzle { groups: [string, string[]][] }
export const puzzles: Puzzle[] = [
  { groups: [['Kubernetes workloads', ['Deployment', 'StatefulSet', 'DaemonSet', 'Job']], ['Inside Postgres', ['Vacuum', 'WAL', 'Replication slot', 'Checkpoint']], ['Unix signals', ['TERM', 'KILL', 'HUP', 'INT']], ['Ways to release', ['Canary', 'Blue-green', 'Rolling', 'Dark launch']]] },
  { groups: [['HTTP errors', ['429', '502', '503', '504']], ['Well-known ports', ['22', '53', '443', '5432']], ['Exit codes', ['126', '127', '137', '143']], ['Powers of two', ['256', '512', '1024', '4096']]] },
  { groups: [['___ pool', ['Connection', 'Thread', 'Node', 'Buffer']], ['Load ___', ['Balancer', 'Shedding', 'Test', 'Average']], ['Named after the sea', ['Helm', 'Harbor', 'Docker', 'Kubernetes']], ['Git commands', ['Rebase', 'Stash', 'Bisect', 'Cherry-pick']]] },
  { groups: [['Keep a fault small', ['Cell', 'Bulkhead', 'Circuit breaker', 'Shuffle shard']], ['Retry politely', ['Backoff', 'Jitter', 'Retry budget', 'Idempotency key']], ['Caches', ['TTL', 'Eviction', 'Stampede', 'Write-through']], ['Agreeing on a leader', ['Quorum', 'Term', 'Election', 'Split vote']]] },
  { groups: [['Training a model', ['Epoch', 'Learning rate', 'Loss', 'Gradient']], ['Serving a language model', ['Token', 'KV cache', 'Prefill', 'Batch slot']], ['The model gets worse', ['Data drift', 'Skew', 'Stale features', 'Late labels']], ['GPU words', ['HBM', 'NVLink', 'CUDA', 'MIG']]] },
  { groups: [['Ways to buy machines', ['Spot', 'On-demand', 'Reserved', 'Savings plan']], ['Common waste', ['Orphaned disk', 'Idle balancer', 'Old snapshot', 'Oversized database']], ['Who pays?', ['Tag', 'Showback', 'Chargeback', 'Unit cost']], ['Data on the move', ['Egress', 'NAT gateway', 'Cross-zone', 'Peering']]] },
  { groups: [['Is this machine busy?', ['top', 'vmstat', 'iostat', 'pidstat']], ['Is it the network?', ['ss', 'dig', 'tcpdump', 'mtr']], ['cgroup v2 files', ['memory.max', 'cpu.max', 'pids.max', 'io.max']], ['Namespaces', ['mount', 'user', 'uts', 'ipc']]] },
  { groups: [['Prove who you are', ['OIDC', 'SAML', 'Passkey', 'mTLS']], ['Know what you ship', ['SBOM', 'Signature', 'Provenance', 'Digest']], ['Ways in', ['Typosquat', 'Phishing', 'SSRF', 'Injection']], ['Only what it needs', ['RBAC', 'Seccomp', 'Network policy', 'Read-only root']]] },
]
