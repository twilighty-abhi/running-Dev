import { PER, spend, type Base, type Sim } from './types.ts'

const D = 800, EACH = 130, START = 9
interface S extends Base { up: number; want: number; admit: number; roll: number; fixed: boolean; slow: number; down: number }
function step(s: S) {
  s.t++
  if (s.t === -5 * PER) s.slow = PER
  if (s.slow > 0) s.slow--
  if (s.down > 0) s.down--
  if (s.roll > 0 && --s.roll === 0) s.fixed = true
  const load = D * s.admit, cap = Math.max(1, s.up * EACH), late = s.slow > 0 || s.down > 0 || load > cap
  s.up += (s.want - s.up) / START - (late && !s.fixed ? s.up * 0.3 : 0)
  const good = s.down ? 0 : Math.min(load, s.up * EACH) * (load > cap ? 0.8 : 1) * (s.slow ? 0.6 : 1)
  s.burn += spend(1 - good / (D * 0.98))
  s.h.push([s.t, (good / D) * 100, Math.min(100, (s.up / 8) * 100), 100])
  s.ok = s.admit === 1 && good >= D * 0.97 ? s.ok + 1 : 0
}
export const probeSpiral: Sim<S> = {
  id: 'probe-spiral', part: 'kubernetes', title: 'Healthy pods keep dying',
  summary: 'The database had one slow minute. It is fine again, and the pods are still being restarted.',
  brief: 'You are on call for Tiffin. The API runs eight pods. The database was slow for a minute and recovered. Since then two or three pods are up at any time.',
  ask: 'What keeps killing the pods?',
  causes: ['A memory leak in the API', 'The liveness check asks the database, times out under load, and Kubernetes restarts the pod', 'The nodes are out of memory', 'The database is still slow'], answer: 1,
  clock: 19 * 60 + 30, before: [[0, 'You are paged: the API is failing.'], [-4, 'The database is fast again.'], [-5, 'The database is slow for a minute.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, up: 8, want: 8, admit: 1, roll: 0, fixed: false, slow: 0, down: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.fixed && b.fixed ? 'The liveness check now only asks whether the process answers.' : a.down && !b.down ? 'The database is back.' : undefined),
  gauges: s => { const g = Math.round(s.h.at(-1)![1]); return [{ v: g + '%', label: 'Requests answered', tone: g < 95 ? 'bad' : 'good' }, { v: `${Math.round(s.up)} of ${s.want}`, label: 'Pods up', tone: s.up < 6.5 ? 'bad' : '' }] },
  lines: [{ label: 'Requests answered', kind: 'main' }, { label: 'Pods up, of the eight you need', kind: 'bad' }, { label: 'Requests coming in', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'probe', label: 'Take the database out of the liveness check', off: s => s.fixed || s.roll > 0, run: s => { s.roll = PER; return 'The change is rolling out. It takes a minute.' } },
    { id: 'more', label: 'Run 16 pods', off: s => s.want > 8, run: s => { s.want = 16; return 'Eight more pods are starting, one after the other.' } },
    { id: 'db', label: 'Restart the database', off: s => s.down > 0, run: s => { s.down = 2 * PER; return 'The database restarts. Every liveness check fails.' } },
  ],
  dials: [{ id: 'admit', label: 'Traffic you let in', options: [[0.3, '30%'], [0.6, '60%'], [1, '100%']], get: s => s.admit, set: (s, v) => { s.admit = v; return `You let in ${v * 100}% of traffic.` } }],
  limit: 30,
  expert(s) { if (!s.fixed && !s.roll) { s.roll = PER; s.admit = 0.3 } else if (s.up > 6.6 && s.admit < 1) s.admit = 1 },
  win: 'All pods stay up at full traffic.',
  explain: [
    'The liveness check called the database. When the database was slow, the check timed out and Kubernetes did what it was told: it restarted healthy pods. The ones that were left got all the traffic, became slow, failed their own checks and were restarted too.',
    'More pods arrive one by one, and each meets the full crowd alone. Letting fewer people in breaks the loop, but the next slow minute starts it again. A liveness check should only ask what a restart can cure.',
  ],
  next: 'For each liveness check, ask: if this fails, does a restart really help?',
  lesson: 'kubernetes/probes-without-self-harm',
  model: 'Eight equal pods, steady traffic, and a check that times out when a pod has more work than it can do. The numbers are illustrative.',
}
