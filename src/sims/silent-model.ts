import { PER, spend, type Base, type Sim } from './types.ts'

/** Delivery estimates go wrong while every technical signal stays green. */
interface S extends Base { bad: number; model: 'v7' | 'v6' | 'rules'; feed: boolean; fix: number; train: number; fresh: number }
function step(s: S) {
  s.t++
  if (s.t === -4 * PER) s.feed = false
  if (s.fix > 0 && --s.fix === 0) { s.feed = true; s.fresh = 2 * PER }
  if (s.fresh > 0) s.fresh--
  if (s.train > 0) s.train--
  // Both models read the broken feed. The simple rule does not.
  const err = s.model === 'rules' ? 9 : s.feed ? (s.fresh ? 11 : 4) : s.model === 'v7' ? 27 : 24
  s.bad += (err - s.bad) * 0.12
  const happy = s.bad < 6 ? 1 : s.bad < 12 ? 0.93 : Math.max(0.35, 1 - (s.bad - 6) / 32)
  s.burn += spend((1 - happy) * 0.5)
  s.h.push([s.t, happy * 100, Math.min(40, s.bad) * 2.5, 100])
  s.ok = s.feed && s.model !== 'rules' && s.bad < 6 ? s.ok + 1 : 0
}
export const silentModel: Sim<S> = {
  id: 'silent-model', part: 'mlops', title: 'Everything is green and everyone is angry',
  summary: 'Delivery estimates are 25 minutes off. No errors, no slow requests, no alerts from the model.',
  brief: 'You are on call for Tiffin. Support is flooded: food arrives 25 minutes after the promised time. The estimate service answers in 40 ms with no errors. Model version 7 went live yesterday. An hour ago the maps team changed their speed data from metres per second to km/h.',
  ask: 'What went wrong?',
  causes: ['Model version 7 is worse than version 6', 'One of the model\'s inputs changed meaning', 'The service needs more machines', 'Customers live further away now'], answer: 1,
  clock: 20 * 60 + 5, before: [[0, 'You are paged by support, not by monitoring: "late" complaints are up tenfold.'], [-4, 'Maps feed: "speeds are now in km/h".']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, bad: 4, model: 'v7', feed: true, fix: 0, train: 0, fresh: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.feed && b.feed ? 'Speeds are converted again before they reach the model.' : a.train && !b.train ? 'The new model is trained, on data that still has the wrong speeds in it.' : undefined),
  gauges: s => [{ v: `${Math.round(s.bad)} min`, label: 'Average error of the estimate', tone: s.bad > 10 ? 'bad' : '' }, { v: '40 ms', label: 'Response time', tone: '' }, { v: '0%', label: 'Errors', tone: '' }],
  lines: [{ label: 'Customers who are content', kind: 'main' }, { label: 'How wrong the estimate is', kind: 'bad' }, { label: 'Normal', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'v6', label: 'Roll back to model version 6', off: s => s.model === 'v6', run: s => { s.model = 'v6'; return 'Version 6 is live. It reads the same speeds, and is wrong in the same way.' } },
    { id: 'rules', label: 'Use the simple rule: distance times three minutes', off: s => s.model === 'rules', run: s => { s.model = 'rules'; return 'Estimates now come from a rule that needs no speed data. Rough, and honest.' } },
    { id: 'fix', label: 'Convert the speeds before the model reads them', off: s => s.feed || s.fix > 0, run: s => { s.fix = 5 * PER; return 'Writing the conversion, with a check that refuses impossible speeds. About five minutes.' } },
    { id: 'train', label: 'Retrain the model on fresh data', off: s => s.train > 0, run: s => { s.train = 15 * PER; return 'Training started. It takes about fifteen minutes and learns from what is in the feed now.' } },
    { id: 'v7', label: 'Put model version 7 back', off: s => s.model === 'v7', run: s => { s.model = 'v7'; return 'Version 7 is live.' } },
  ],
  limit: 25,
  expert(s) { if (!s.feed && !s.fix) { s.fix = 5 * PER; s.model = 'rules' } else if (s.feed && !s.fresh && s.model === 'rules') s.model = 'v7' },
  win: 'Estimates are right again, and the model is back in charge.',
  explain: [
    'The model did exactly what it was trained to do, with numbers that had changed their meaning. A street with a speed of 8 now said 30, so every road looked almost four times as fast, and every promise came out too early. Nothing crashed, so nothing alerted.',
    'The simple rule stopped the harm while the input was repaired. Rolling back the model did not help, because both versions drink from the same tap. Retraining would have taught the mistake to the next version.',
  ],
  next: 'Next time, ask: would I hear about it if this were wrong and fast? Check inputs for impossible values, and compare estimates with what really happened.',
  lesson: 'mlops/data-checks',
  model: 'One input, one number that matters, and customers who react within minutes. In real life, the truth about a prediction often arrives much later.',
}
