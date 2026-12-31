import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { series: number; mem: number; label: boolean; load: number; up: boolean; seen: boolean; fault: boolean; wiped: boolean }
function step(s: S) {
  s.t++
  if (s.t === 2 * PER) s.fault = true
  if (s.label) s.series += 0.9 / PER // millions of time series, one for each order
  if (s.up && s.series > s.mem) { s.up = false; s.load = Math.round(1.5 * PER) }
  else if (!s.up && --s.load <= 0) { if (s.series > s.mem) s.load = Math.round(1.5 * PER); else s.up = true }
  if (s.up && s.fault && !s.seen && s.t > 3 * PER) s.seen = true
  s.burn += spend(s.fault && !s.seen ? 0.3 : 0)
  s.h.push([s.t, s.up ? 100 : 0, Math.min(100, (s.series / s.mem) * 100), 100])
  s.ok = s.up && !s.label && (s.seen || s.t <= 2 * PER) ? s.ok + 1 : 0
}
export const blankGraphs: Sim<S> = {
  id: 'blank-graphs', part: 'observability', title: 'Every graph went blank',
  summary: 'The monitoring server keeps dying. If something else breaks now, nobody will be told.',
  brief: 'You are on call for Tiffin. The site seems fine. The metrics server runs out of memory, reads its data back for a minute and a half, and dies again. No alert can fire.',
  ask: 'Why does it need so much memory all of a sudden?',
  causes: ['Someone opened a very large dashboard', 'A new label with the order number makes a new time series for every order', 'The disk is slow', 'It keeps too many days of history'], answer: 1,
  clock: 15 * 60 + 20, before: [[0, 'A watchdog pages you: no metrics for a minute.'], [-3, 'The metrics server runs out of memory.'], [-6, 'Release 440 is out: "add order_id to payment metrics".']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, series: 1.3, mem: 4, label: true, load: 0, up: true, seen: false, fault: false, wiped: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.seen && b.seen ? 'An alert at last: three in ten card payments have been failing. A colleague fixes it.' : !a.up && b.up ? 'The metrics server is up. The graphs are back.' : a.up && !b.up ? 'The metrics server ran out of memory again.' : undefined),
  gauges: s => [{ v: s.up ? 'On' : 'Off', label: 'Monitoring', tone: s.up ? 'good' : 'bad' }, { v: s.series.toFixed(1) + 'M', label: `Time series, room for ${s.mem}M`, tone: s.series > s.mem ? 'bad' : '' }],
  lines: [{ label: 'What you can see', kind: 'main' }, { label: 'Memory it needs', kind: 'bad' }, { label: 'What you should see', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'boot', label: 'Restart the metrics server', off: s => s.up, run: s => { s.load = Math.round(1.5 * PER); return 'It starts reading its data back from the beginning.' } },
    { id: 'mem', label: 'Give it more memory', off: s => s.mem > 4, run: s => { s.mem = 8; if (!s.up) s.load = Math.round(1.5 * PER); return 'It has twice the memory and is reading its data back.' } },
    { id: 'drop', label: 'Drop the order number before it is stored', off: s => !s.label, run: s => { s.label = false; return 'No new series arrive. The ones it already has still need memory.' } },
    { id: 'wipe', label: 'Delete the recent data', run: s => { s.series = 1; s.wiped = true; if (!s.up) s.load = 2; return 'It starts empty. The last hours of every graph are gone.' } },
  ],
  limit: 25,
  expert(s) { if (s.label) s.label = false; else if (s.mem === 4) { s.mem = 8; if (!s.up) s.load = Math.round(1.5 * PER) } },
  win: 'The graphs are back, and they will stay.',
  explain: [
    'A metric keeps one time series for each combination of labels. A label for the status has five values. A label for the order number has a new one for every order, so the memory it needed grew by the minute.',
    'More memory or an empty start only buys minutes while new series keep coming. Drop the label first, then give it room to read back what it has. Meanwhile payments were failing, and nobody was told, because the thing that tells you was the thing that broke.',
  ],
  next: 'Put a limit on series for each app, and have something outside your monitoring page you when it goes silent.',
  lesson: 'observability/cardinality',
  model: 'One metrics server that needs memory for each series and dies when it runs out. The numbers are illustrative.',
}
