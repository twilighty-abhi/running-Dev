import { PER, spend, type Base, type Sim } from './types.ts'

const D = 900
interface S extends Base { f: number; admit: number; bug: boolean; roll: number; fixed: boolean; down: number; cold: number; extra: boolean }
function step(s: S) {
  s.t++
  if (s.t === -4 * PER) s.bug = true
  if (s.roll > 0 && --s.roll === 0) { s.bug = false; s.fixed = true }
  let c = s.bug ? 600 : 1000
  if (s.down > 0) { c = 0; if (--s.down === 0) s.cold = 5 * PER } else if (s.cold > 0) { s.cold--; c *= 0.65 }
  if (s.extra) c *= 0.88
  const want = D * s.admit * (1 + 0.02 * Math.sin(s.t / 5)), load = want * (1 + 3 * s.f)
  const p = c <= 0 ? 0 : load <= c ? 1 : (c / load) ** 2.2
  s.f += (1 - p - s.f) * 0.3
  const done = Math.min(want, want * p * (1 + (1 - p) * 0.6))
  s.burn += spend(1 - done / (D * 0.98))
  s.h.push([s.t, done, load, D])
  s.ok = s.fixed && s.admit === 1 && done > D * 0.95 ? s.ok + 1 : 0
}
export const retryStorm: Sim<S> = {
  id: 'retry-storm', part: 'designing-for-failure', title: 'Checkout is failing at lunch',
  summary: 'A release went out six minutes ago. Orders are failing and the database is flat out.',
  brief: 'You are on call for Tiffin. Orders began failing after a 12:58 release, and the database is at 100% CPU.',
  ask: 'What is keeping it down?',
  causes: ['The slow query in the new release', 'Retries are piling on more work than the database can finish', 'There are too few app servers', 'The database process is stuck'], answer: 1,
  clock: 13 * 60 + 4, before: [[0, 'You are paged: checkout errors above 50%.'], [-6, 'Release 418 goes out.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, f: 0, admit: 1, bug: false, roll: 0, fixed: false, down: 0, cold: 0, extra: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.fixed && b.fixed ? (b.f > 0.4 ? 'Rollback done. Orders are still failing.' : 'Rollback done.') : a.down && !b.down ? 'Database is back, with an empty cache.' : undefined),
  gauges: s => { const [, g, l] = s.h.at(-1)!, pc = Math.round(Math.min(1, g / (D * 0.98)) * 100); return [{ v: pc + '%', label: 'Orders completing', tone: pc < 95 ? 'bad' : 'good' }, { v: (l / D).toFixed(1) + 'x', label: 'Database load', tone: l > 1000 ? 'bad' : '' }] },
  lines: [{ label: 'Orders completed', kind: 'main' }, { label: 'Requests hitting the database', kind: 'bad' }, { label: 'Orders people want to place', kind: 'want' }],
  max: 4000, unit: v => (v ? v / 1000 + 'k' : '0'),
  acts: [
    { id: 'roll', label: 'Roll back the release', off: s => s.roll > 0 || s.fixed, run: s => { s.roll = PER; return 'Rolling back. It takes a minute.' } },
    { id: 'add', label: 'Add app servers', off: s => s.extra, run: s => { s.extra = true; return 'More app servers open more database connections.' } },
    { id: 'boot', label: 'Restart the database', off: s => s.down > 0 || s.cold > 0, run: s => { s.down = 2 * PER; return 'Database restarting. Nothing works for two minutes.' } },
  ],
  dials: [{ id: 'admit', label: 'Traffic you let in', options: [[0.3, '30%'], [0.6, '60%'], [1, '100%']], get: s => s.admit, set: (s, v) => { s.admit = v; return `You let in ${v * 100}% of traffic.` } }],
  limit: 30,
  expert(s) { if (!s.fixed && !s.roll) { s.roll = PER; s.admit = 0.3 } else if (s.fixed && s.f < 0.03 && s.admit < 1) s.admit = s.admit === 0.3 ? 0.6 : 1 },
  win: 'Orders are flowing at full traffic.',
  explain: [
    'The release started it. Retries kept it going. Each failed order came back up to three more times, so the database spent its time on requests that had already timed out. Rolling back removes the trigger but leaves the loop.',
    'Letting in less traffic breaks the loop. Then you fix the cause and open the doors in steps. More app servers push harder on the part that is already full, and a restart empties the cache at the worst moment.',
  ],
  next: 'Next time, ask: if I remove the trigger, does it recover by itself?',
  lesson: 'designing-for-failure/metastable-failures',
  model: 'One database, steady demand, and every failed request retried up to three times. The numbers are illustrative.',
}
