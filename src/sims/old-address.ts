import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { stale: number; oldUp: boolean; boot: number; back: boolean; ttl: boolean; move: number }
function step(s: S) {
  s.t++
  if (s.boot > 0 && --s.boot === 0) s.oldUp = true
  if (s.t === -4 * PER) s.oldUp = false
  // Records with a day to live leave the caches slowly. When DNS points back, fresh lookups learn the old address again.
  s.stale += s.back ? (1 - s.stale) * 0.02 : -s.stale * 0.0008
  const g = s.oldUp ? 100 : (1 - s.stale) * 100
  s.burn += spend(1 - g / 100)
  s.h.push([s.t, g, s.stale * 100, 100])
  s.ok = s.t > 0 && g > 99 ? s.ok + 1 : 0
}
export const oldAddress: Sim<S> = {
  id: 'old-address', part: 'designing-for-failure', title: 'Half the city cannot find us',
  summary: 'The API moved to a new machine this morning. It works for you, and not for most of your customers.',
  brief: 'You are on call for Tiffin. The API moved to a new address at 10:00, and the old machine was switched off a few minutes later. Everything looks right from the office.',
  ask: 'Why do so many people get no answer?',
  causes: ['The new machine is too small', 'Their networks still remember the old address, and nobody is there any more', 'The firewall blocks some countries', 'The app has a bug'], answer: 1,
  clock: 10 * 60 + 9, before: [[0, 'You are paged: requests are down by 60%.'], [-4, 'The old machine is switched off.'], [-9, 'DNS now points to the new machine. The old record was valid for a day.']],
  start() { const s: S = { t: -9 * PER, h: [], burn: 0, ok: 0, stale: 0.68, oldUp: true, boot: 0, back: false, ttl: false, move: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.oldUp && b.oldUp && b.t > 0 ? 'The old machine answers again and passes every request to the new one.' : undefined),
  gauges: s => { const g = Math.round(s.h.at(-1)![1]); return [{ v: g + '%', label: 'Customers who get an answer', tone: g < 95 ? 'bad' : 'good' }, { v: Math.round(s.stale * 100) + '%', label: 'Still use the old address', tone: s.oldUp ? '' : 'bad' }] },
  lines: [{ label: 'Customers who get an answer', kind: 'main' }, { label: 'Customers using the old address', kind: 'bad' }, { label: 'Customers who try', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'ttl', label: 'Let the DNS record expire after a minute', off: s => s.ttl, run: s => { s.ttl = true; return 'New lookups expire after a minute. The copies already out there do not know that.' } },
    { id: 'back', label: 'Point DNS back at the old address', off: s => s.back, run: s => { s.back = true; return 'New lookups get the old address again.' } },
    { id: 'pass', label: 'Start the old machine and pass its traffic on', off: s => s.oldUp || s.boot > 0, run: s => { s.boot = Math.round(1.5 * PER); return 'The old machine is starting. It takes a minute and a half.' } },
    { id: 'more', label: 'Add another new machine', run: () => 'Two new machines now wait for people who never arrive.' },
  ],
  limit: 25,
  expert(s) { if (!s.oldUp && !s.boot) s.boot = Math.round(1.5 * PER) },
  win: 'Everyone gets an answer, whichever address they use.',
  explain: [
    'A DNS answer comes with a time for which it may be remembered, and here that was a day. The move changed the answer for people who ask today. Everyone who asked yesterday kept the old address, and the machine behind it was gone.',
    'You cannot reach into other people\'s caches. Lowering the time now only helps with the next move, and pointing back sends new people to a dead machine as well. So keep the old address alive until nobody uses it.',
  ],
  next: 'Lower the TTL a day before you move, and switch the old address off when its traffic has stopped, not when the plan says so.',
  lesson: 'designing-for-failure/dns-as-infrastructure',
  model: 'One record valid for a day, and caches that forget it evenly over time. The numbers are illustrative.',
}
