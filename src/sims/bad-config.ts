import { PER, spend, type Base, type Sim } from './types.ts'

/** 20 locations. A bad rules file crashes the proxy in each location that loads it. It keeps being re-sent. */
interface S extends Base { sick: number; push: boolean; bypass: boolean; revert: number; good: boolean; boot: number }
function step(s: S) {
  s.t++
  if (s.push && !s.good && s.t % 3 === 0) s.sick = Math.min(20, s.sick + 1)
  if (s.revert > 0 && --s.revert === 0) s.good = true
  if (s.boot > 0 && --s.boot === 0 && !s.good) s.sick = Math.max(s.sick, s.push ? 14 : 0)
  if (s.good && s.push && s.t % 2 === 0) s.sick = Math.max(0, s.sick - 1)
  const served = s.bypass ? 0.97 : 1 - (s.boot ? 20 : s.sick) / 20
  s.burn += spend(1 - served)
  s.h.push([s.t, served * 100, (s.sick / 20) * 100, 100])
  s.ok = s.good && s.sick === 0 && !s.bypass ? s.ok + 1 : 0
}
export const badConfig: Sim<S> = {
  id: 'bad-config', part: 'safe-delivery', title: 'Nobody deployed anything',
  summary: 'Locations are dropping one by one. The deploy log is empty.',
  brief: 'You are on call for Tiffin, now in 20 locations. Edge proxies are crashing one location at a time. The last code release was two days ago. A bot-blocking rules file is rebuilt every few minutes and sent everywhere.',
  ask: 'What is spreading?',
  causes: ['A denial-of-service attack', 'A memory leak in the last release', 'A bad rules file that every proxy loads', 'A failing network provider'], answer: 2,
  clock: 11 * 60 + 28, before: [[0, 'You are paged: 5 of 20 locations returning errors.'], [-2, 'Rules file 9021 generated. It is twice its usual size.']],
  start() { const s: S = { t: -5 * PER, h: [], burn: 0, ok: 0, sick: 0, push: false, bypass: false, revert: 0, good: false, boot: 0 }; while (s.t < 0) { if (s.t === -Math.round(1.25 * PER)) s.push = true; step(s) } return s },
  step,
  tell: (a, b) => (!a.good && b.good ? (b.push ? 'The last good rules file is going out.' : 'The last good file is ready, but sending is paused.') : a.boot && !b.boot ? (b.good ? 'Proxies are back.' : 'Proxies restarted and loaded the bad file again.') : a.sick < 20 && b.sick === 20 ? 'Every location is down.' : undefined),
  gauges: s => { const [, v] = s.h.at(-1)!; return [{ v: Math.round(v) + '%', label: 'Requests served', tone: v < 99 ? 'bad' : 'good' }, { v: String(20 - s.sick), label: 'Healthy locations of 20', tone: s.sick ? 'bad' : 'good' }] },
  lines: [{ label: 'Requests served', kind: 'main' }, { label: 'Locations with the bad file', kind: 'bad' }, { label: 'Normal', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'stop', label: 'Stop sending rules files', off: s => !s.push, run: s => { s.push = false; return 'Sending is paused. Locations that have the bad file still have it.' } },
    { id: 'send', label: 'Resume sending rules files', off: s => s.push, run: s => { s.push = true; return s.good ? 'Sending resumed with the good file.' : 'Sending resumed. The file is still bad.' } },
    { id: 'revert', label: 'Put back yesterday\'s rules file', off: s => s.revert > 0 || s.good, run: s => { s.revert = 2 * PER; return 'Rebuilding the last known good file. Two minutes.' } },
    { id: 'bypass', label: 'Turn bot blocking off or on', run: s => { s.bypass = !s.bypass; return s.bypass ? 'Bot blocking is off everywhere. Proxies no longer read the file, and some bots get through.' : 'Bot blocking is back on.' } },
    { id: 'boot', label: 'Restart every proxy', off: s => s.boot > 0, run: s => { s.boot = PER; return 'Restarting all proxies at once. Everything is down for a minute.' } },
    { id: 'code', label: 'Roll back the last code release', run: () => 'Rolled back two-day-old code. Nothing changes.' },
  ],
  limit: 25,
  expert(s) { if (!s.bypass && !s.good) s.bypass = true; if (!s.good && !s.revert) s.revert = 2 * PER; if (s.good && !s.push) s.push = true; if (s.good && s.sick === 0) s.bypass = false },
  win: 'Every location is healthy with bot blocking on.',
  explain: [
    'A data file did what a bad release does, without going through the release process. It was built automatically, sent everywhere, and loaded by a program that could not cope with it.',
    'The fast way out was the switch: stop using the feature that reads the file, then repair the file in calm. Restarting only loads the same file again.',
  ],
  next: 'Next time, ask: what changed that was not a deploy? Config, data, rules, certificates and flags all count.',
  lesson: 'safe-delivery/config-is-a-deploy',
  model: 'One location picks up the file every 15 seconds. The pattern follows several public outages; the numbers are illustrative.',
}
