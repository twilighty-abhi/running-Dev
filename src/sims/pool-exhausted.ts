import { PER, spend, type Base, type Sim } from './types.ts'

/** Orders hold a database connection while they call a slow payment provider. */
interface S extends Base { pay: number; held: number; pods: number; cut: boolean; timeout: number; max: number; dbdown: number }
const RATE = 18
function step(s: S) {
  s.t++
  if (s.t === -4 * PER) s.pay = 12
  if (s.dbdown > 0) s.dbdown--
  const size = Math.min(s.pods * 10, s.max), hold = 0.05 + (s.cut ? 0 : Math.min(s.pay, s.timeout)), need = RATE * hold
  const crowd = s.pods * 10 > 200 ? 0.6 : 1 // too many server connections slow every query
  const flow = s.dbdown ? 0 : Math.min(1, (size / need) * crowd)
  s.held = s.dbdown ? 0 : Math.min(size, need)
  // Browsing shares the pool. Paying fails while the provider is slow, unless it is queued for later.
  const browse = flow, paid = s.cut ? flow : s.pay > s.timeout ? 0 : flow
  const good = 100 * (0.8 * browse + 0.2 * (s.cut ? paid * 0.95 : paid))
  s.burn += spend(1 - good / 100)
  s.h.push([s.t, good, (s.held / size) * 100, 100])
  s.ok = good >= 98.5 && s.cut ? s.ok + 1 : 0
}
export const poolExhausted: Sim<S> = {
  id: 'pool-exhausted', part: 'databases', title: 'The database is bored and nobody can connect',
  summary: 'Every page times out waiting for a connection. The database is 5% busy.',
  brief: 'You are on call for Tiffin. Every page is timing out, including ones that have nothing to do with payments. The logs say "timed out waiting for a connection". The database is 5% busy.',
  ask: 'Who is holding the connections?',
  causes: ['A runaway report', 'Orders that wait for the payment provider with a connection open', 'A connection leak in last week\'s release', 'Too many visitors'], answer: 1,
  clock: 19 * 60 + 8, before: [[0, 'You are paged: page errors above 50%.'], [-4, 'Payment provider: "some requests may be slow".']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, pay: 0.3, held: 0, pods: 4, cut: false, timeout: 30, max: 500, dbdown: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (a.dbdown && !b.dbdown ? 'The database is back, and the same requests have taken every connection again.' : undefined),
  gauges: s => { const [, g, held] = s.h.at(-1)!; return [{ v: Math.round(g) + '%', label: 'Pages working', tone: g < 98 ? 'bad' : 'good' }, { v: Math.round(held) + '%', label: 'Connections in use', tone: held > 90 ? 'bad' : '' }] },
  lines: [{ label: 'Pages working', kind: 'main' }, { label: 'Connections in use', kind: 'bad' }, { label: 'Normal', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'time', label: 'Give the payment call a 2-second timeout', off: s => s.timeout <= 2, run: s => { s.timeout = 2; return 'Payment calls give up after 2 seconds. Connections come back sooner. Payments still fail.' } },
    { id: 'cut', label: 'Take orders now, charge the card later', off: s => s.cut, run: s => { s.cut = true; return 'Orders are saved and payment moves to a queue. No connection waits for the provider.' } },
    { id: 'pods', label: 'Triple the app servers', off: s => s.pods > 4, run: s => { s.pods = 12; return 'Three times the pools, and three times the connections to fill.' } },
    { id: 'more', label: 'Double the pool on each server', off: s => s.pods >= 24, run: s => { s.pods *= 2; return 'Bigger pools. They fill up too, a little later.' } },
    { id: 'boot', label: 'Restart the database', off: s => s.dbdown > 0, run: s => { s.dbdown = 2 * PER; return 'Restarting. Every connection drops, and nothing works for two minutes.' } },
  ],
  limit: 25,
  expert(s) { if (!s.cut) s.cut = true },
  win: 'Pages load, and orders wait safely for the provider.',
  explain: [
    'Each order opened a database connection, then called the payment provider and waited. When the provider slowed from 0.3 to 12 seconds, orders held forty times as many connections. The pool ran dry, and pages that never touch payments had to queue behind them.',
    'A timeout frees connections and saves the rest of the site. Moving the slow call out of the transaction fixes it. Bigger pools only change how long it takes to fill them.',
  ],
  next: 'Next time, ask: what am I holding while I wait for somebody else?',
  lesson: 'databases/connections-and-pooling',
  model: 'One shared pool, steady traffic, one order in five page loads. Charging later assumes the business accepts that some payments fail after the order.',
}
