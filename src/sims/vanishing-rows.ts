import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { rows: number; script: boolean; side: number; over: number; swap: number; swapped: boolean; lostDay: boolean }
function step(s: S) {
  s.t++
  if (s.t === -4 * PER) s.script = true
  if (s.script && !s.over) s.rows = Math.max(0, s.rows - 0.7)
  if (s.swap > 0) s.swap--
  if (s.side > 0 && --s.side === 0) s.rows = 100
  if (s.over > 0 && --s.over === 0) { s.rows = 100; s.lostDay = true; s.burn += 0.12 }
  const g = s.swap || s.over ? 0 : s.rows
  s.burn += spend(1 - g / 100)
  s.h.push([s.t, g, 100 - s.rows, 100])
  s.ok = !s.script && g > 99 ? s.ok + 1 : 0
}
export const vanishingRows: Sim<S> = {
  id: 'vanishing-rows', part: 'recovery', title: 'Restaurants are disappearing',
  summary: 'Every few seconds another restaurant is gone from the app, and from the database.',
  brief: 'You are on call for Tiffin. A cleanup script that should remove closed restaurants was started against production, and its filter is wrong. A replica is running, and last night\'s backup is fine.',
  ask: 'What will bring the restaurants back?',
  causes: ['Switching to the replica', 'Rolling back the last release', 'A copy of the data from before the script began', 'Waiting for the caches to refresh'], answer: 2,
  clock: 11 * 60 + 24, before: [[0, 'You are paged: one in three restaurants is missing.'], [-4, 'Someone starts cleanup-restaurants, from a laptop.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, rows: 100, script: false, side: 0, over: 0, swap: 0, swapped: false, lostDay: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (a.side && !b.side ? (b.script ? 'The rows are back. The script is deleting them again.' : 'The missing rows are copied back. Today\'s orders are untouched.') : a.over && !b.over ? 'Last night\'s backup is live. Every order from today is gone.' : a.swap && !b.swap ? 'The replica is in charge. It has the same rows missing.' : undefined),
  gauges: s => { const g = Math.round(s.h.at(-1)![1]); return [{ v: g + '%', label: 'Restaurants customers can see', tone: g < 99 ? 'bad' : 'good' }, { v: s.lostDay ? 'Lost' : 'Safe', label: 'Orders from today', tone: s.lostDay ? 'bad' : '' }] },
  lines: [{ label: 'Restaurants customers can see', kind: 'main' }, { label: 'Restaurants deleted', kind: 'bad' }, { label: 'What there should be', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'stop', label: 'Stop the script', off: s => !s.script, run: s => { s.script = false; return 'The script is stopped. What it deleted stays deleted.' } },
    { id: 'swap', label: 'Switch to the replica', off: s => s.swapped || s.over > 0, run: s => { s.swap = PER; s.swapped = true; return 'The replica takes over. Nothing works for a minute.' } },
    { id: 'side', label: 'Restore a copy from 11:19 beside production, and copy the rows back', off: s => s.side > 0 || s.over > 0 || s.rows === 100, run: s => { s.side = 5 * PER; return 'A second database is replaying the log up to 11:19. It takes five minutes.' } },
    { id: 'over', label: 'Restore last night\'s backup over production', off: s => s.over > 0 || s.side > 0, run: s => { s.over = 7 * PER; s.script = false; return 'Production is off while the backup is loaded. It takes seven minutes.' } },
  ],
  limit: 30,
  expert(s) { if (s.script) s.script = false; else if (s.rows < 99 && !s.side) s.side = 5 * PER },
  win: 'Every restaurant is back.',
  explain: [
    'A replica copies every change within a second, and a wrong delete is a change like any other. It protects you from a dead machine, not from a mistake. Only a copy from before the mistake has the rows.',
    'Restore that copy beside production, take the rows you need, and leave the rest alone. Restoring over production also brings the restaurants back, and throws away every order since last night. Whatever you choose, stop the script first.',
  ],
  next: 'Try it before you need it: restore one table to a point in time, next to production, and write down how long it took.',
  lesson: 'recovery/replication-is-not-backup',
  model: 'One database with a continuous log archive, one replica, and a script that deletes at a steady pace. The numbers are illustrative.',
}
