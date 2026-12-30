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

import { judge as failover, type Setup } from './failover.ts'
import { fit, MODELS, perMillion } from './fit.ts'
import { play as change, RIGHT, type Step } from './schema.ts'
const F = (p: Partial<Setup> = {}): Setup => ({ mode: 'async', far: 'zone', wait: 30, fence: true, ...p })
test('failover: async loses writes, sync does not, and sync with one copy can stop', () => {
  assert.ok(failover(F(), 'dies').lost > 0); assert.equal(failover(F({ mode: 'sync' }), 'dies').lost, 0)
  assert.ok(failover(F({ mode: 'sync' }), 'copy').down > 0); assert.equal(failover(F({ mode: 'quorum' }), 'copy').down, 0)
})
test('failover: a hasty timeout fails over for a blip', () => { assert.ok(failover(F({ wait: 10 }), 'blip').down > failover(F({ wait: 30 }), 'blip').down) })
test('failover: two primaries only without fencing and with async copies', () => { assert.ok(failover(F({ fence: false }), 'split').conflict > 0); assert.equal(failover(F(), 'split').conflict, 0); assert.equal(failover(F({ fence: false, mode: 'quorum' }), 'split').conflict, 0) })
test('schema: exactly one of the 720 orders works', () => {
  const all = (a: Step[]): Step[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => all([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r])))
  const good = all(RIGHT).filter(o => change(o).every(r => !r.bad))
  assert.deepEqual(good, [RIGHT])
})
test('fit: 70 billion parameters at 16 bits need several big GPUs, and 4 bits need one', () => { assert.ok(!fit(MODELS.l, 16, 80, 1, 2000).fits); assert.ok(fit(MODELS.l, 16, 80, 4, 2000).fits); assert.ok(fit(MODELS.l, 4, 80, 1, 2000).fits) })
test('fit: key-value memory of an 8 billion model is about 131 kB a token', () => assert.equal(Math.round(fit(MODELS.s, 16, 24, 1, 1).chat * 1e9), 131072))
test('fit: half the use doubles the price', () => assert.equal(perMillion(2, 1000, 0.25) / perMillion(2, 1000, 0.5), 2))

import { bestPlan, LINES, WEEK } from './bill.ts'
import { CUSTOMERS, hand, hurt } from './cells.ts'
import { plan } from './commit.ts'
import { compare } from './metal.ts'
import { outcome, price } from './recover.ts'
test('bill: the best plan leaves the traps and the two databases alone', () => { const b = bestPlan(); for (const x of ['standby', 'bak', 'db']) assert.ok(!b.ids.includes(x)); assert.ok(LINES.filter(l => b.ids.includes(l.id)).reduce((a, l) => a + l.hours, 0) <= WEEK); assert.ok(b.saves > 12000) })
test('commitments: promising everything for three years loses in a bad future, and a modest promise does not', () => {
  assert.ok(plan(1, 3, 'fall', false).saved < plan(0.6, 3, 'fall', false).saved); assert.ok(plan(1, 3, 'fall', false).saved < 0); assert.ok(plan(0.5, 3, 'fall', false).saved > 0.15)
  assert.ok(plan(1, 3, 'fall', false).wasted > 300); assert.equal(plan(0, 3, 'flat', false).saved, 0)
})
test('recovery: two live regions do not survive a stolen key, plain backups elsewhere do', () => {
  assert.equal(outcome('active', 'thief', false, false)[0], Infinity); assert.ok(outcome('restore', 'thief', false, false)[0] < Infinity)
  assert.ok(price('restore', false, true) < price('pilot', false, false)); assert.ok(outcome('active', 'region', false, false)[0] < outcome('restore', 'region', false, false)[0])
})
test('cells: smaller groups hurt fewer, and shuffling hurts fewest', () => {
  assert.equal(hurt('shared', 2).down, CUSTOMERS); assert.equal(hurt('cells', 2).down, 200); assert.equal(hurt('shuffle', 2).groups, 66); assert.equal(hurt('shuffle', 4).groups, 495)
  assert.ok(hurt('shuffle', 2).down < 20); const h = hand(5, 4); assert.equal(new Set(h).size, 4); assert.deepEqual(h, hand(5, 4))
})
test('metal: small loads favour the cloud, big steady ones do not, and spikes change the answer', () => {
  const l = { cores: 8, tb: 1, egress: 0.5, busy: 50, hours: 30, rate: 60 }, c = compare(l); assert.ok(c.cloud.total < c.own.total && c.cloud.total < c.rent.total)
  const b = compare({ ...l, cores: 512, tb: 300, egress: 200 }); assert.ok(b.own.total < b.cloud.total && b.rent.total < b.cloud.total)
  assert.ok(compare({ ...l, cores: 128, busy: 5 }).own.machines > compare({ ...l, cores: 128, busy: 50 }).own.machines * 5)
})

import { simulate as golden, type Path } from './golden.ts'
import { advise, kwh, TIERS } from './tiers.ts'
test('home lab: the cheapest tier that covers the goals, never over budget', () => {
  assert.equal(advise(3000, false, ['k8s']).best.id, 0); assert.equal(advise(700, false, ['k8s', 'ha']).best.id, 3); assert.equal(advise(100, false, ['ha']).best.usd <= 100, true)
  assert.ok(advise(150, false, ['gpu']).extra.some(x => /rent a GPU/.test(x))); assert.ok(TIERS.every(t => t.usd > 0 === t.inr > 0)); assert.equal(Math.round(kwh(100)), 73)
})
const G: Path = { force: false, hatch: true, update: 'prs', scope: 'small', day2: true }
test('golden path: a good one is adopted without a mandate and stays supportable', () => { const r = golden(G); assert.ok(r.on >= 25, String(r.on)); assert.equal(r.swamped, undefined); assert.ok(r.drift < 0.5) })
test('golden path: a mandate without an exit swamps the team, and copies drift', () => { assert.ok(golden({ ...G, force: true, hatch: false, day2: false, scope: 'whole', update: 'copy' }).swamped! < 12); assert.ok(golden({ ...G, update: 'copy' }).drift > 0.7) })
