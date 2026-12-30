import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { disk: number; slot: boolean; batch: boolean; grow: number; size: number; dead: boolean; corrupt: boolean; boot: number }
function step(s: S) {
  s.t++
  const rate = (s.batch ? 1.5 : 0.7) / PER // percent of the original disk written each tick
  if (s.boot > 0) s.boot--
  if (!s.dead && !s.boot) s.disk += s.slot ? rate : -Math.min(6 / PER * 2, Math.max(0, s.disk - 41))
  if (s.grow > 0 && --s.grow === 0) s.size = 150
  const pc = (s.disk / s.size) * 100
  if (pc >= 100) s.dead = true
  if (s.dead && pc < 97 && !s.corrupt) { s.dead = false; s.boot = PER }
  const up = !s.dead && !s.boot && !s.corrupt
  s.burn += spend(up ? 0 : 1)
  s.h.push([s.t, up ? 100 : 0, Math.min(100, pc), 80])
  s.ok = up && !s.slot && pc < 80 ? s.ok + 1 : 0
}
export const walDisk: Sim<S> = {
  id: 'wal-disk', part: 'databases', title: 'The disk that keeps filling',
  summary: 'The Postgres disk is at 88% and climbing. Nobody changed anything today.',
  brief: 'You are on call for Tiffin. The primary database disk is at 88% and rising by the minute. Orders still work. The tables have not grown, but the write-ahead log directory is huge. A reporting replica was switched off on Tuesday.',
  ask: 'Why is the log not being cleaned up?',
  causes: ['The nightly backup failed', 'A replication slot is holding it for a replica that no longer exists', 'Autovacuum is behind', 'The import job is writing too much'], answer: 1,
  clock: 21 * 60 + 12, before: [[0, 'You are paged: database disk above 85%.'], [-3, 'Menu import job starts.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, disk: 80, slot: true, batch: false, grow: 0, size: 100, dead: false, corrupt: false, boot: 0 }; while (s.t < 0) { if (s.t === -3 * PER) s.batch = true; step(s) } s.disk = 88; s.h.at(-1)![2] = 88; return s },
  step,
  tell: (a, b) => (!a.dead && b.dead ? 'The disk is full. Postgres has stopped accepting writes.' : a.size !== b.size ? 'The bigger disk is ready.' : a.boot && !b.boot ? 'Postgres is accepting orders again.' : undefined),
  gauges: s => { const [, up, pc] = s.h.at(-1)!; return [{ v: up ? 'Yes' : 'No', label: 'Taking orders', tone: up ? 'good' : 'bad' }, { v: Math.round(pc) + '%', label: 'Disk used', tone: pc > 85 ? 'bad' : '' }] },
  lines: [{ label: 'Orders working', kind: 'main' }, { label: 'Disk used', kind: 'bad' }, { label: 'Safe level', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'slot', label: 'Drop the unused replication slot', off: s => !s.slot, run: s => { s.slot = false; return 'Slot dropped. Postgres can recycle old log files at its next checkpoints.' } },
    { id: 'grow', label: 'Grow the disk', off: s => s.grow > 0 || s.size > 100, run: s => { s.grow = 4 * PER; return 'Resize requested. It takes about four minutes.' } },
    { id: 'batch', label: 'Pause the import job', off: s => !s.batch, run: s => { s.batch = false; return 'Import paused. The disk fills more slowly.' } },
    { id: 'rm', label: 'Delete the oldest log files by hand', off: s => s.corrupt, run: s => { s.corrupt = true; s.disk -= 40; return 'Postgres needed those files. It will not start. You are now restoring from backup.' } },
    { id: 'boot', label: 'Restart Postgres', off: s => s.boot > 0, run: s => { s.boot = PER; return 'Restarting. The log is still there afterwards.' } },
  ],
  limit: 25,
  expert(s) { if (s.slot) { s.batch = false; s.slot = false } },
  win: 'The log is shrinking and the disk is safe.',
  explain: [
    'A replication slot is a promise to keep every log record until a named replica has read it. The replica was switched off, the slot was not, and Postgres kept its promise all week. The import only made it fill faster.',
    'Dropping the slot lets Postgres clean up by itself. Growing the disk buys time but fixes nothing. Deleting log files by hand is how a full disk becomes a restore from backup.',
  ],
  next: 'Next time, ask: what is asking the database to keep this? Then set a limit on it (max_slot_wal_keep_size) before you need one.',
  lesson: 'databases/replication-and-slots',
  model: 'One primary, a steady write rate, and a slot that never moves. Clean-up speed is illustrative.',
}
