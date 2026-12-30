import assert from 'node:assert/strict'
import { test } from 'node:test'
import { average, PLANS, release } from './rollout.ts'
import { judge, type Design } from './size.ts'

test('rollout: smaller first waves do less damage and take longer', () => {
  const a = PLANS.map(p => average(p.waves, 10, false))
  assert.ok(a[0].damage > a[1].damage && a[1].damage > a[2].damage); assert.ok(a[0].hours < a[2].hours)
})
test('rollout: an ARM location in wave one catches the ARM bug early', () => {
  assert.equal(release([1, 3, 6, 10], 10, true, 'arm').hurt.length, 1)
  assert.equal(release([1, 3, 6, 10], 10, false, 'arm').hurt.length, 5)
})
test('rollout: a wait shorter than the slow bug lets it spread', () => assert.ok(release([1, 3, 6, 10], 5, false, 'slow').hurt.length > release([1, 3, 6, 10], 30, false, 'slow').hurt.length))
const D = (app: Design['app'], db: Design['db'], ...extras: string[]): Design => ({ app, db, extras })
test('size: a sensible design exists at every scale', () => {
  assert.ok(judge(100, D('one', 'same', 'backups')).fits)
  assert.ok(judge(1000, D('one', 'managed', 'backups', 'cdn')).fits)
  assert.ok(judge(10000, D('two', 'standby', 'backups', 'cdn', 'slo')).fits)
  assert.ok(judge(100000, D('fleet', 'standby', 'backups', 'cdn', 'slo', 'cache')).fits)
  assert.ok(judge(1000000, D('fleet', 'replicas', 'backups', 'cdn', 'slo', 'cache')).fits)
})
test('size: building for millions at 100 users is called out', () => { const j = judge(100, D('k8s', 'sharded', 'backups', 'kafka', 'mesh', 'region')); assert.ok(!j.fits && j.waste.length >= 4) })
test('size: one server falls over at a million users', () => assert.ok(judge(1000000, D('one', 'same', 'backups')).over.length))

import { run } from './burn.ts'
import { lose, pack } from './pack.ts'
import { fatalZones, layout, majority, state } from './quorum.ts'
import { simulate } from './queue.ts'
test('quorum: majorities and the even-number trap', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 7].map(majority), [1, 2, 2, 3, 3, 4])
  assert.equal(state(layout(4, 3)).tolerates, state(layout(3, 3)).tolerates)
  assert.ok(!state(layout(3, 3).map((m, i) => ({ ...m, up: i === 0 }))).writes)
})
test('quorum: two zones always have a fatal one, three do not', () => { assert.ok(fatalZones(3, 2).length && fatalZones(5, 2).length); assert.equal(fatalZones(3, 3).length, 0); assert.equal(fatalZones(5, 3).length, 0) })
test('burn rate: matches the workbook for a full outage at 99.9%', () => {
  const r = run(99.9, { errors: 100, minutes: 60 })
  assert.equal(r.page, 1); assert.equal(Math.round(r.burn), 1000)
})
test('burn rate: a slow leak opens a ticket and does not page', () => { const r = run(99.9, { errors: 0.2, minutes: 2880 }); assert.equal(r.page, undefined); assert.ok(r.rules[2].at) })
test('burn rate: a short blip at 99.9% stays quiet while a simple rule pages', () => { const r = run(99.9, { errors: 5, minutes: 3 }, { over: 5, percent: 1 }); assert.ok(r.spent < 0.01); assert.ok(r.naive); assert.equal(r.page, undefined) })
test('queue: waiting explodes near full, and a short line protects the rest', () => {
  const at = (busy: number, limit = 1000) => simulate({ busy, workers: 4, limit, spread: 'mixed' })
  assert.ok(at(95).p99 > 2.5 * at(60).p99); assert.ok(at(130, 4).p99 < at(130).p99 / 10); assert.ok(at(130, 4).turned > 0.2); assert.equal(at(50).turned, 0)
})
test('queue: uneven work is slower at the same load', () => assert.ok(simulate({ busy: 80, workers: 4, limit: 1000, spread: 'mixed' }).p99 > simulate({ busy: 80, workers: 4, limit: 1000, spread: 'steady' }).p99))
test('packing: more requested means more nodes, less used; too little means trouble at lunch', () => {
  assert.ok(pack(4, false).nodes.length > pack(1.4, false).nodes.length); assert.ok(pack(4, false).cpu < pack(1.4, false).cpu)
  const thin = pack(0.6, false); assert.ok(thin.hot + thin.slow > 0)
  assert.ok([1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4].some(f => { const r = pack(f, true); return !r.hot && !r.slow && !lose(r).pending && r.cpu > 0.3 }), 'a good fit exists')
  assert.equal(lose(pack(2, true)).pending, 0)
})
