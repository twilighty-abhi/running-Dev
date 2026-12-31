import { PER, spend, type Base, type Sim } from './types.ts'

const IN = 300 // orders a minute
interface S extends Base { q: number; poison: boolean; back: number; workers: number; adding: number; boot: number; aside: number; safe: boolean; lost: number }
function step(s: S) {
  s.t++
  if (s.aside > 0 && --s.aside === 0) { s.safe = true; s.poison = false }
  if (s.adding > 0 && --s.adding === 0) s.workers = 12
  if (s.boot > 0) s.boot--
  if (!s.poison && !s.safe && --s.back <= 0) s.poison = true
  const room = s.workers * 150 * (s.boot ? 0 : s.poison ? 0.08 * (4 / s.workers) : 1)
  const out = Math.min(room, IN + s.q * PER); s.q = Math.max(0, s.q + (IN - out) / PER)
  const wait = s.q / IN
  s.burn += spend(out < IN ? 1 - out / IN : wait > 5 ? 0.4 : 0)
  s.h.push([s.t, Math.min(100, (out / IN) * 100), s.boot ? 0 : s.poison ? 14 : 100, 100])
  s.ok = s.safe && s.q < 30 ? s.ok + 1 : 0
}
export const poisonMessage: Sim<S> = {
  id: 'poison-message', part: 'designing-for-failure', title: 'The kitchens have gone quiet',
  summary: 'Customers can pay. The orders wait in a queue, and hardly any of them reach a kitchen.',
  brief: 'You are on call for Tiffin. Payments look normal, and restaurants are phoning to ask where the orders are. The queue is growing by 280 a minute.',
  ask: 'Why does the queue not move?',
  causes: ['There are too few workers', 'One message crashes every worker that picks it up, and then goes back in the queue', 'The queue service is slow', 'The kitchens stopped answering'], answer: 1,
  clock: 12 * 60 + 40, before: [[0, 'You are paged: orders wait more than 5 minutes.'], [-3, 'Workers restart again and again.'], [-6, 'A new partner sends its first orders.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, q: 0, poison: true, back: 0, workers: 4, adding: 0, boot: 0, aside: 0, safe: false, lost: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.safe && b.safe ? 'Message 88213 is set aside after three tries. The workers stay up.' : !a.poison && b.poison ? 'Workers are crashing again. The partner sent another one.' : a.workers < b.workers ? 'Twelve workers are running.' : a.boot && !b.boot ? 'Workers are back.' : undefined),
  gauges: s => { const g = s.h.at(-1)![1]; return [{ v: Math.round(g) + '%', label: 'Of new orders reach a kitchen', tone: g < 95 ? 'bad' : 'good' }, { v: Math.round(s.q).toLocaleString('en'), label: 'Orders waiting', tone: s.q > 600 ? 'bad' : '' }] },
  lines: [{ label: 'Orders reaching a kitchen', kind: 'main' }, { label: 'Workers that stay up', kind: 'bad' }, { label: 'Orders coming in', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'more', label: 'Run three times as many workers', off: s => s.workers > 4 || s.adding > 0, run: s => { s.adding = PER; return 'Eight more workers are starting.' } },
    { id: 'boot', label: 'Restart the workers', off: s => s.boot > 0, run: s => { s.boot = PER; return 'All workers restart. The message is still first in line.' } },
    { id: 'aside', label: 'Set a message aside after three failed tries', off: s => s.safe || s.aside > 0, run: s => { s.aside = PER; return 'The new rule goes out. It takes a minute.' } },
    { id: 'purge', label: 'Empty the queue', off: s => s.q < 1, run: s => { const n = Math.round(s.q); s.burn += (n / IN / 43.2) * 1.5; s.lost += n; s.q = 0; s.poison = false; s.back = 20; return `${n.toLocaleString('en')} paid orders are gone.` } },
  ],
  limit: 40,
  expert(s) { if (!s.safe && !s.aside) { s.aside = PER; s.adding = PER } },
  win: 'The queue is empty and every order has reached a kitchen.',
  explain: [
    'One order from the new partner had the quantity "two" where a number belongs. The worker that read it crashed before it could say "done", so the queue handed the same message to the next worker, which crashed as well.',
    'More workers only crash in greater numbers. Emptying the queue throws away orders that people paid for, and the partner sends the next bad one minutes later. Set the message aside after a few tries, and then extra workers help with the pile.',
  ],
  next: 'Ask of every queue you own: what happens to a message that can never succeed, and who looks at it?',
  lesson: 'designing-for-failure/retries-without-self-harm',
  model: 'One queue read in order, steady demand, and workers that need time to start again after a crash. The numbers are illustrative.',
}
