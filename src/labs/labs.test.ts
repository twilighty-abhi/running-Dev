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
