import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { rate: number; sent: number; crowd: number; cap: number; adding: number; saved: boolean; off: boolean }
function step(s: S) {
  s.t++
  if (s.t === -3 * PER) s.rate = 100
  if (s.adding > 0 && --s.adding === 0) s.cap = 1200
  s.sent += s.rate / PER
  // Every thousand messages a minute bring about twelve people a second, who stay around for two or three minutes.
  s.crowd += (s.rate * 12 - s.crowd) * 0.06
  const want = 300 + s.crowd, load = s.saved ? 300 + s.crowd / 4 : want, g = load <= s.cap ? 1 : (s.cap / load) * 0.85
  s.burn += spend(1 - g)
  s.h.push([s.t, want * g, load, want])
  s.ok = g > 0.97 && s.rate > 0 ? s.ok + 1 : 0
}
export const halfPrice: Sim<S> = {
  id: 'half-price', part: 'judgement', title: 'Half price for everyone',
  summary: 'Marketing is sending three million push messages. Nobody told the people who run the servers.',
  brief: 'You are on call for Tiffin. "Half price until 13:00" is going out to 100,000 phones a minute, and will for half an hour. Every phone opens the same page.',
  ask: 'What is the fastest way to serve them all?',
  causes: ['Bigger database machines', 'Control how fast the crowd arrives, and make the page it opens cheap', 'Restart the servers to clear the load', 'Block traffic from the push service'], answer: 1,
  clock: 12 * 60 + 10, before: [[0, 'You are paged: two in three requests fail.'], [-3, 'The campaign starts.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, rate: 0, sent: 0, crowd: 0, cap: 600, adding: 0, saved: false, off: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (a.cap < b.cap ? 'Twice as many servers are running.' : undefined),
  gauges: s => { const [, g, , w] = s.h.at(-1)!, pc = Math.round((g / w) * 100); return [{ v: pc + '%', label: 'Requests answered', tone: pc < 95 ? 'bad' : 'good' }, { v: Math.round(Math.min(3000, s.sent)).toLocaleString('en') + 'k', label: 'Messages sent, of 3,000k' }] },
  lines: [{ label: 'Requests answered a second', kind: 'main' }, { label: 'Work for your servers', kind: 'bad' }, { label: 'Requests people make', kind: 'want' }],
  max: 1600, unit: v => String(v),
  acts: [
    { id: 'more', label: 'Double the servers', off: s => s.cap > 600 || s.adding > 0, run: s => { s.adding = 3 * PER; return 'Six more servers are starting. It takes three minutes.' } },
    { id: 'saved', label: 'Serve a saved copy of the offer page', off: s => s.saved, run: s => { s.saved = true; return 'The offer page now comes from the cache. Only orders reach the app.' } },
    { id: 'boot', label: 'Restart the servers', run: s => { s.burn += 0.012; return 'For half a minute nobody gets an answer. Then the same crowd is back.' } },
  ],
  dials: [{ id: 'rate', label: 'Messages sent each minute', options: [[0, 'None'], [20, '20,000'], [100, '100,000']], get: s => s.rate, set: (s, v) => { s.rate = v; return v ? `The campaign sends ${v},000 messages a minute.` : 'The campaign is paused. That is safe, and it has to run again before you are done.' } }],
  limit: 28,
  expert(s) { if (!s.saved) { s.saved = true; s.rate = 20 } },
  win: 'Everyone gets an answer, and the campaign is still running.',
  explain: [
    'This crowd was made by one sender, and a sender can slow down. That takes effect in a minute or two. New servers take three minutes, and twice as many are still not enough at this pace.',
    'Everyone opens the same page, so it has to be built once and not a thousand times a second. A saved copy leaves the servers with the work that differs between people: the orders.',
  ],
  next: 'Ask marketing for one thing: the send rate. Agree on it before the campaign, and test at that rate.',
  lesson: 'judgement/users-are-not-requests',
  model: 'Each message brings a fixed share of people, who stay for a few minutes. The numbers are illustrative.',
}
