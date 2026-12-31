/** Longer or shorter: things engineers wait for, in seconds. Values are typical or are the documented default. */
export const waits: { n: string; s: number; show: string }[] = [
  { n: 'Read from main memory', s: 1e-7, show: 'about 100 nanoseconds' },
  { n: 'Random read from a local NVMe drive', s: 1e-4, show: 'about 100 microseconds' },
  { n: 'Round trip inside one data centre', s: 5e-4, show: 'about half a millisecond' },
  { n: 'Seek on a spinning disk', s: 0.008, show: 'about 8 milliseconds' },
  { n: 'Round trip from Mumbai to Virginia', s: 0.2, show: 'about 200 milliseconds' },
  { n: "glibc's wait for a DNS server before it tries again", s: 5, show: '5 seconds' },
  { n: 'Time between readiness checks, by default', s: 10, show: '10 seconds' },
  { n: '99.999% uptime: downtime allowed in 30 days', s: 26, show: '26 seconds' },
  { n: 'How long Linux keeps a closed connection in TIME_WAIT', s: 60, show: '60 seconds' },
  { n: '99.99% uptime: downtime allowed in 30 days', s: 259, show: '4 minutes 19 seconds' },
  { n: 'Longest run of an AWS Lambda function', s: 900, show: '15 minutes' },
  { n: '99.9% uptime: downtime allowed in 30 days', s: 2592, show: '43 minutes' },
  { n: 'Linux waits this long before its first TCP keepalive', s: 7200, show: '2 hours' },
  { n: 'Longest job on a GitHub-hosted runner', s: 21600, show: '6 hours' },
  { n: '99.9% uptime: downtime allowed in a year', s: 31536, show: '8 hours 46 minutes' },
  { n: 'Prometheus keeps your data, by default', s: 1296000, show: '15 days' },
  { n: "A standard Let's Encrypt certificate lives", s: 7776000, show: '90 days' },
  { n: 'A client certificate made by kubeadm lives', s: 31536000, show: '1 year' },
  { n: 'Kubernetes waits before it kills a stopping pod', s: 30, show: '30 seconds' },
  { n: 'The longest pause between restarts in CrashLoopBackOff', s: 300, show: '5 minutes' },
  { n: 'Kubernetes keeps events, by default', s: 3600, show: '1 hour' },
]
/** Two things to compare. They differ by at least three times, and get closer as the run goes on. */
export function pair(r: () => number, run: number, not?: number): [number, number] {
  const limit = run < 4 ? 1e12 : run < 8 ? 2000 : 60
  for (let i = 0; i < 400; i++) {
    const a = not ?? Math.floor(r() * waits.length), b = Math.floor(r() * waits.length), q = Math.max(waits[a].s, waits[b].s) / Math.min(waits[a].s, waits[b].s)
    if (a !== b && q >= 3 && q <= (i < 300 ? limit : 1e12)) return [a, b]
  }
  return [0, waits.length - 1]
}
