import { PER, spend, type Base, type Sim } from './types.ts'

/** A fleet on spare capacity that is taken back in waves during the evening peak. */
interface S extends Base { spot: number; steady: number; coming: number; amount: number; mix: boolean; shed: boolean; wave: boolean }
const NEED = 40
function step(s: S) {
  s.t++
  if (s.wave && s.t % 6 === 0) s.spot = Math.max(s.mix ? 14 : 4, s.spot - (s.mix ? 1 : 3))
  if (s.mix && s.spot < 24 && s.t % 4 === 0) s.spot++
  if (s.coming > 0 && --s.coming === 0) s.steady += s.amount
  const have = s.spot + s.steady, want = NEED * (s.shed ? 0.6 : 1), p = have >= want ? 1 : (have / want) ** 2.5
  const served = p * (s.shed ? 0.9 : 1) // shedding turns off pictures and suggestions, not orders
  s.burn += spend(1 - served)
  s.h.push([s.t, served * 100, (have / NEED) * 100, 100])
  s.ok = served > 0.98 ? s.ok + 1 : 0
}
export const spotWave: Sim<S> = {
  id: 'spot-wave', part: 'cost', title: 'The cheap machines are leaving',
  summary: 'The fleet was moved to spare capacity last month to save 65%. At the evening peak, the provider wants it back.',
  brief: 'You are on call for Tiffin. Machines disappear every few seconds with two minutes of notice. Last month the whole fleet moved to spot capacity, one machine type in one zone, to save 65%. It is the evening peak.',
  ask: 'Why are so many leaving at once?',
  causes: ['A bug in the autoscaler', 'They are all the same type in the same place, so one shortage takes them together', 'The machines are failing health checks', 'The account reached its spending limit'], answer: 1,
  clock: 19 * 60 + 31, before: [[0, 'You are paged: orders failing, capacity below target.'], [-1, 'Interruption notices for 12 machines.']],
  start() { const s: S = { t: -5 * PER, h: [], burn: 0, ok: 0, spot: 46, steady: 0, coming: 0, amount: 0, mix: false, shed: false, wave: false }; while (s.t < 0) { if (s.t === -Math.round(1.5 * PER)) s.wave = true; step(s) } return s },
  step,
  tell: (a, b) => (a.steady !== b.steady ? `${b.steady - a.steady} on-demand machines have joined.` : undefined),
  gauges: s => { const [, g, c] = s.h.at(-1)!; return [{ v: Math.round(g) + '%', label: 'Requests served', tone: g < 98 ? 'bad' : 'good' }, { v: String(s.spot + s.steady), label: `Machines, of ${NEED} needed`, tone: c < 100 ? 'bad' : '' }] },
  lines: [{ label: 'Requests served', kind: 'main' }, { label: 'Capacity you have', kind: 'bad' }, { label: 'Capacity you need', kind: 'want' }],
  max: 125, unit: v => Math.round(v) + '%',
  acts: [
    { id: 'od', label: 'Start 24 on-demand machines', off: s => s.coming > 0 || s.steady > 0, run: s => { s.coming = 3 * PER; s.amount = 24; return 'Full price, and nobody takes them back. Ready in about three minutes.' } },
    { id: 'mix', label: 'Allow ten machine types in three zones', off: s => s.mix, run: s => { s.mix = true; return 'The fleet may now use spare capacity wherever there is some.' } },
    { id: 'shed', label: 'Turn off pictures and suggestions', off: s => s.shed, run: s => { s.shed = true; return 'Orders need less from each machine now. Pages are plainer.' } },
    { id: 'back', label: 'Turn pictures and suggestions back on', off: s => !s.shed, run: s => { s.shed = false; return 'Full pages again.' } },
    { id: 'more', label: 'Ask for twice as many of the same spot machines', run: () => 'The request is accepted, and nothing arrives. There are none left of that type in that zone.' },
  ],
  limit: 25,
  expert(s) { if (!s.steady && !s.coming) { s.coming = 3 * PER; s.amount = 24; s.mix = true; s.shed = true } else if (s.shed && s.spot + s.steady >= NEED) s.shed = false },
  win: 'There is enough capacity, and full pages are back.',
  explain: [
    'Spare capacity is cheap because it can be taken back. One machine type in one zone is one bet: when that pool runs short, everything leaves together, and it runs short exactly when everyone is busy.',
    'The repair is a base of on-demand machines that can carry the essentials, and spot from many types and zones on top. Turning off extras buys the minutes that new machines need. The saving gets smaller, and it becomes real.',
  ],
  next: 'Next time, ask of any saving: what did we give up for it, and when will we find out?',
  lesson: 'cost/compute-pricing',
  model: 'A steady wave of interruptions and 40 machines needed at peak. Real interruptions are less regular. The numbers are illustrative.',
}
