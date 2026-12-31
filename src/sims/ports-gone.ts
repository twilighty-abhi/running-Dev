import { PER, spend, type Base, type Sim } from './types.ts'

/** Each new outgoing connection keeps its port for a minute after it closes. */
const HOLD = 60
interface S extends Base { n: number; adding: number; ports: number; roll: number; reuse: boolean; boot: number }
const want = (t: number) => 2600 + 2200 * Math.max(0, Math.min(1, t / (8 * PER)))
function step(s: S) {
  s.t++
  if (s.adding > 0 && --s.adding === 0) s.n = 8
  if (s.roll > 0 && --s.roll === 0) s.reuse = true
  if (s.boot > 0) s.boot--
  const d = s.t < -3 * PER ? 1500 : want(s.t), each = d / s.n, max = s.ports / HOLD
  const g = Math.min(1, s.reuse ? 1 : max / each) * (s.boot ? 0.5 : 1)
  s.burn += spend(1 - g)
  s.h.push([s.t, g * 100, s.reuse ? 3 : Math.min(100, (each / max) * 100), 100])
  s.ok = g > 0.99 && (s.reuse || s.t > 9 * PER) ? s.ok + 1 : 0
}
export const portsGone: Sim<S> = {
  id: 'ports-gone', part: 'linux', title: 'Idle servers, angry customers',
  summary: 'Payments fail with "cannot assign requested address". The servers are 12% busy.',
  brief: 'You are on call for Tiffin. Four servers call the payment service for every order. Lunch is starting, and more and more of those calls fail before they leave the machine.',
  ask: 'What has run out?',
  causes: ['Processor time', 'Local ports: every call opens a new connection and keeps its port for a minute', 'Memory', 'The payment service\'s patience'], answer: 1,
  clock: 11 * 60 + 58, before: [[0, 'You are paged: payments fail.'], [-3, 'Traffic passes the level of yesterday\'s peak.'], [-5, 'Release 431 is out: "simplify the HTTP client".']],
  start() { const s: S = { t: -5 * PER, h: [], burn: 0, ok: 0, n: 4, adding: 0, ports: 28232, roll: 0, reuse: false, boot: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.reuse && b.reuse ? 'Connections are reused again. A handful now carry everything.' : a.n < b.n ? 'Eight servers are running, each with its own ports.' : a.boot && !b.boot ? 'The servers are back. The kernel still holds the ports.' : b.t === 5 * PER && !b.reuse ? 'Traffic is still climbing towards the peak.' : undefined),
  gauges: s => { const [, g, p] = s.h.at(-1)!; return [{ v: Math.round(g) + '%', label: 'Payments that go through', tone: g < 95 ? 'bad' : 'good' }, { v: Math.round(p) + '%', label: 'Local ports in use', tone: p > 90 ? 'bad' : '' }, { v: '12%', label: 'Processor in use' }] },
  lines: [{ label: 'Payments that go through', kind: 'main' }, { label: 'Local ports in use', kind: 'bad' }, { label: 'Payments people make', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'more', label: 'Add four servers', off: s => s.n > 4 || s.adding > 0, run: s => { s.adding = 3 * PER; return 'Four more servers are starting. It takes three minutes.' } },
    { id: 'range', label: 'Allow a wider range of ports', off: s => s.ports > 30000, run: s => { s.ports = 64000; return 'Each server can now use 64,000 ports instead of 28,000.' } },
    { id: 'reuse', label: 'Turn connection reuse back on', off: s => s.reuse || s.roll > 0, run: s => { s.roll = 2 * PER; return 'The change is rolling out. It takes two minutes.' } },
    { id: 'boot', label: 'Restart the app on every server', off: s => s.boot > 0, run: s => { s.boot = PER; return 'The app restarts. Half of the requests fail while it does.' } },
  ],
  limit: 30,
  expert(s) { if (s.ports < 30000) s.ports = 64000; if (!s.reuse && !s.roll) s.roll = 2 * PER },
  win: 'Payments go through, with ports to spare.',
  explain: [
    'The release dropped connection reuse, so each payment opened a new connection. When one closes, Linux keeps its port for 60 seconds in case a late packet arrives. With 28,000 ports, a server can open about 470 connections a second to one address, and no more.',
    'A wider range moves the wall, and lunch walks into it a few minutes later. Restarting the app frees nothing, because the kernel holds the ports. Reuse removes the limit, since a few connections carry everything.',
  ],
  next: 'When a machine is idle and failing, look for something that is counted: ports, open files, connections, processes.',
  lesson: 'linux/limits-you-forget',
  model: 'Traffic climbs from 2,600 to 4,800 payments a second in eight minutes. The port range and the 60 seconds are the Linux defaults. The rest is illustrative.',
}
