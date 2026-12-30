import { PER, spend, type Base, type Sim } from './types.ts'

const D = 5000 // reads a second at peak
interface S extends Base { hit: number; admit: number; rolling: boolean; roll: number; lock: boolean; extra: boolean }
function step(s: S) {
  s.t++
  if (s.rolling && s.t % 4 === 0 && s.roll < 12) { s.roll++; s.hit *= 0.86 }
  const want = D * s.admit, misses = want * (1 - s.hit) * (s.lock ? 0.35 : 1), cap = 900 * (s.extra ? 0.85 : 1)
  const p = misses <= cap ? 1 : (cap / misses) ** 4
  s.hit *= 0.999 // entries also expire
  // A miss that completes fills the cache. One that times out does not.
  s.hit = Math.min(0.97, s.hit + (s.rolling && s.roll < 12 ? 0.25 : 1) * 0.05 * p * (0.97 - s.hit) * Math.min(1, misses / 200 + 0.3))
  const served = want * (s.hit + (1 - s.hit) * p)
  s.burn += spend(1 - served / D)
  s.h.push([s.t, served, misses, D])
  s.ok = !s.rolling && s.admit === 1 && served > D * 0.97 ? s.ok + 1 : 0
}
export const coldCache: Sim<S> = {
  id: 'cold-cache', part: 'designing-for-failure', title: 'The menu will not load',
  summary: 'A routine upgrade is restarting the cache machines one by one. The database was not meant to notice.',
  brief: 'You are on call for Tiffin. The menu page is failing for more and more people. A routine upgrade is restarting the cache machines one at a time, and each comes back empty. The database behind them is flat out.',
  ask: 'Why does it not recover by itself?',
  causes: ['The new cache version is slower', 'Queries time out before they can refill the cache', 'The database has lost its indexes', 'Too few cache machines are left'], answer: 1,
  clock: 12 * 60 + 41, before: [[0, 'You are paged: menu errors above 30%.'], [-3, 'Cache upgrade starts, one machine at a time.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, hit: 0.96, admit: 1, rolling: false, roll: 0, lock: false, extra: false }; while (s.t < 0) { if (s.t === -3 * PER) s.rolling = true; step(s) } return s },
  step,
  tell: (a, b) => (a.hit < 0.9 && b.hit >= 0.9 ? 'The cache is warm again.' : a.roll < 12 && b.roll === 12 ? 'The upgrade has emptied every cache machine.' : undefined),
  gauges: s => { const [, g] = s.h.at(-1)!, pc = Math.round((g / D) * 100); return [{ v: pc + '%', label: 'Menu pages served', tone: pc < 95 ? 'bad' : 'good' }, { v: Math.round(s.hit * 100) + '%', label: 'Found in the cache', tone: s.hit < 0.8 ? 'bad' : '' }] },
  lines: [{ label: 'Pages served', kind: 'main' }, { label: 'Queries reaching the database', kind: 'bad' }, { label: 'Pages people want', kind: 'want' }],
  max: 6000, unit: v => (v ? v / 1000 + 'k' : '0'),
  acts: [
    { id: 'stop', label: 'Pause the cache upgrade', off: s => !s.rolling, run: s => { s.rolling = false; return 'Upgrade paused. The machines already restarted are still empty.' } },
    { id: 'lock', label: 'Let one query per item fill the cache', off: s => s.lock, run: s => { s.lock = true; return 'Now a missing item is fetched once, while others wait for that answer.' } },
    { id: 'extra', label: 'Add app servers', off: s => s.extra, run: s => { s.extra = true; return 'More app servers ask the same questions, over more connections.' } },
    { id: 'flush', label: 'Clear the cache and start clean', run: s => { s.hit = 0.02; return 'The cache is empty everywhere. Every read goes to the database.' } },
  ],
  dials: [{ id: 'admit', label: 'Visitors you let in', options: [[0.1, '10%'], [0.4, '40%'], [1, '100%']], get: s => s.admit, set: (s, v) => { s.admit = v; return `You let in ${v * 100}% of visitors.` } }],
  limit: 30,
  expert(s) { if (s.rolling) { s.rolling = false; s.lock = true; s.admit = 0.1 } else if (s.admit === 0.1 && s.hit > 0.75) s.admit = 0.4; else if (s.admit === 0.4 && s.hit > 0.88) s.admit = 1 },
  win: 'The menu loads for everyone.',
  explain: [
    'The database was sized for the few reads that miss the cache. When the cache emptied, twenty times as many arrived. Queries timed out, and a query that times out puts nothing in the cache, so the next visitor asked again.',
    'Pausing the upgrade stops it getting worse. What lets it recover is less work: fewer visitors for a while, and one query per missing item instead of thousands. Then let people in as the cache fills.',
  ],
  next: 'Next time, ask: could this start from empty at lunch? If not, the cache is part of the database, and deserves the same care.',
  lesson: 'databases/replicas-caches-and-staleness',
  model: 'One database, one kind of page, and a cache that fills only when queries finish. The pattern follows several public outages; the numbers are illustrative.',
}
