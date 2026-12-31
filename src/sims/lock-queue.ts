import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { report: boolean; alter: boolean; halt: boolean; again: number; boot: number; pool: number; room: number; done: boolean }
function step(s: S) {
  s.t++
  if (s.t === -2 * PER) s.alter = true
  if (s.boot > 0 && --s.boot === 0) { s.report = true; s.alter = !s.halt }
  if (s.again > 0 && --s.again === 0 && !s.halt && !s.done) s.alter = true
  if (s.alter && !s.report) { s.alter = false; s.done = true }
  const stuck = s.alter && s.report && !s.boot
  s.pool = s.boot ? 0 : stuck ? Math.min(s.room, s.pool + 9) : Math.max(22, s.pool - 25)
  const full = s.pool >= s.room, ok = s.boot ? 0 : stuck ? (full ? 0 : 35) : s.pool > 60 ? 80 : 100
  s.burn += spend(1 - ok / 100)
  s.h.push([s.t, ok, (s.pool / s.room) * 100, 100])
  s.ok = ok === 100 && (s.halt || s.done) ? s.ok + 1 : 0
}
export const lockQueue: Sim<S> = {
  id: 'lock-queue', part: 'databases', title: 'One small column',
  summary: 'A migration that takes a few milliseconds has been running for two minutes, and nothing that touches orders comes back.',
  brief: 'You are on call for Tiffin. A release is adding an empty column to the orders table. The database is 4% busy, and every page that reads orders hangs.',
  ask: 'What is everybody waiting for?',
  causes: ['The migration is rewriting the whole table', 'The migration waits for a long report, and everyone else waits behind the migration', 'The database ran out of memory', 'An index on orders is missing'], answer: 1,
  clock: 14 * 60 + 4, before: [[0, 'You are paged: order pages time out.'], [-2, 'The release starts its migration: ALTER TABLE orders ADD COLUMN note.'], [-6, 'Finance starts the monthly payout report. It reads all orders.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, report: true, alter: false, halt: false, again: 0, boot: 0, pool: 22, room: 200, done: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.alter && b.alter && b.t > 0 ? 'The pipeline tried the migration again. Everything waits again.' : !a.done && b.done ? 'The migration got its lock and finished in 8 milliseconds.' : a.boot && !b.boot ? 'The database is back. The report and the release start again by themselves.' : undefined),
  gauges: s => { const [, g] = s.h.at(-1)!; return [{ v: g + '%', label: 'Order pages that load', tone: g < 95 ? 'bad' : 'good' }, { v: `${Math.round(s.pool)} of ${s.room}`, label: 'Connections in use', tone: s.pool > s.room * 0.8 ? 'bad' : '' }] },
  lines: [{ label: 'Order pages that load', kind: 'main' }, { label: 'Connections in use', kind: 'bad' }, { label: 'What customers expect', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'cancel', label: 'Cancel the migration', off: s => !s.alter, run: s => { s.alter = false; s.again = 18; return s.halt ? 'The migration is cancelled. The line behind it moves.' : 'The migration is cancelled. The pipeline marks it as failed.' } },
    { id: 'halt', label: 'Stop the release pipeline', off: s => s.halt, run: s => { s.halt = true; return 'The pipeline will not try again. What it already started is still waiting.' } },
    { id: 'kill', label: 'End the finance report', off: s => !s.report || s.boot > 0, run: s => { s.report = false; return 'The report ends 40 minutes short. Finance has to start it again.' } },
    { id: 'conn', label: 'Allow more connections', off: s => s.room > 200, run: s => { s.room = 400; return 'Twice as many people can now wait.' } },
    { id: 'boot', label: 'Restart the database', off: s => s.boot > 0, run: s => { s.boot = 2 * PER; return 'The database restarts. Nothing works for two minutes.' } },
  ],
  limit: 30,
  expert(s) { if (!s.halt) s.halt = true; else if (s.alter) s.alter = false },
  win: 'Order pages load, and nothing is waiting to lock the table again.',
  explain: [
    'Adding an empty column is instant, but for that instant it needs the table to itself. A long report was reading the table, so the migration waited. Postgres serves locks in order, so every later query waited behind the migration, even though reading and reading never conflict.',
    'Cancel the one in the middle and the line moves. Ending the report works too, and costs finance their afternoon. More connections only make a longer line, and a restart brings back everyone who was in it.',
  ],
  next: 'Give every migration a lock_timeout of a second or two and let it try again. Then it gives up before anyone notices.',
  lesson: 'databases/locks-that-stop-the-world',
  model: 'One table, one long read, one migration, and a steady stream of short queries. The numbers are illustrative.',
}
