import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sims } from './index.ts'
import { play } from './types.ts'

for (const sim of sims) {
  test(`${sim.id}: an expert recovers quickly`, () => {
    const r = play(sim, s => sim.expert(s))
    assert.ok(r.won, 'expert run did not recover')
    assert.ok(r.mins <= sim.limit / 2, `took ${r.mins} min`)
  })
  test(`${sim.id}: doing nothing does not recover`, () => assert.ok(!play(sim, () => {}).won))
  test(`${sim.id}: runs are repeatable`, () => assert.equal(play(sim, s => sim.expert(s)).burn, play(sim, s => sim.expert(s)).burn))
  test(`${sim.id}: numbers stay finite and in range`, () => {
    const { s } = play(sim, () => {})
    for (const row of s.h) for (const v of row.slice(1)) assert.ok(Number.isFinite(v) && v >= 0, String(row))
  })
}
const by = (id: string) => sims.find(s => s.id === id)!
const act = (sim: any, s: any, id: string) => sim.acts.find((a: any) => a.id === id).run(s)
test('retry-storm: rollback alone stays broken', () => { const m = by('retry-storm'); assert.ok(!play(m, (s, i) => { if (!i) act(m, s, 'roll') }).won) })
test('wal-disk: deleting log files by hand is fatal', () => { const m = by('wal-disk'); assert.ok(!play(m, (s, i) => { if (!i) { act(m, s, 'rm'); act(m, s, 'slot') } }).won) })
test('wal-disk: a bigger disk alone does not fix it', () => { const m = by('wal-disk'); assert.ok(!play(m, (s, i) => { if (!i) act(m, s, 'grow') }).won) })
test('bad-config: a restart alone does not fix it', () => { const m = by('bad-config'); assert.ok(!play(m, (s, i) => { if (!i) act(m, s, 'boot') }).won) })
test('cold-cache: pausing the upgrade alone does not recover', () => { const m = by('cold-cache'); assert.ok(!play(m, (s, i) => { if (!i) act(m, s, 'stop') }).won) })
test('cold-cache: letting fewer people in for a while does', () => { const m = by('cold-cache'); assert.ok(play(m, (s, i) => { if (!i) { act(m, s, 'stop'); m.dials![0].set(s, 0.1) } if (i && (s as any).hit > 0.85) m.dials![0].set(s, 1) }).won) })
test('pool-exhausted: bigger pools, more servers and restarts do not recover', () => { const m = by('pool-exhausted'); for (const a of ['pods', 'more', 'boot', 'time']) assert.ok(!play(m, (s, i) => { if (!i) act(m, s, a) }).won, a) })
test('gpu-queue: a restart alone does not recover, a prompt limit does', () => { const m = by('gpu-queue'); assert.ok(!play(m, (s, i) => { if (!i) act(m, s, 'boot') }).won); assert.ok(play(m, (s, i) => { if (!i) act(m, s, 'cap') }).won) })
test('pool-exhausted: a timeout saves the other pages but not payments', () => { const m = by('pool-exhausted'), r = play(m, (s, i) => { if (!i) act(m, s, 'time') }); const g = r.s.h.at(-1)![1]; assert.ok(g > 70 && g < 90, String(g)) })
const alone = (id: string, ...acts: string[]) => play(by(id), (s, i) => { if (!i) for (const a of acts) act(by(id), s, a) }).won
test('quorum-lost: adding a member, restarting workers or waiting does not help', () => { for (const a of ['add', 'boot', 'wait']) assert.ok(!alone('quorum-lost', a), a); assert.ok(alone('quorum-lost', 'disk')) })
test('leaked-key: removing the commit or the machines does not stop it', () => { for (const a of ['commit', 'kill', 'issue']) assert.ok(!alone('leaked-key', a), a) })
test('leaked-key: switching it off at once costs an outage, issuing first does not', () => {
  const m = by('leaked-key'), rash = play(m, (s, i) => { if (!i) { act(m, s, 'revoke'); act(m, s, 'issue') } }), calm = play(m, s => m.expert(s))
  assert.ok(rash.won && calm.won); assert.ok(rash.burn > calm.burn)
})
test('spot-wave: more of the same never arrives', () => { assert.ok(!alone('spot-wave', 'more')); assert.ok(!alone('spot-wave', 'shed')) })
test('silent-model: rolling back or retraining does not help, fixing the input does', () => { for (const a of ['v6', 'rules', 'train']) assert.ok(!alone('silent-model', a), a); assert.ok(alone('silent-model', 'fix')) })
const burn = (id: string, ...acts: string[]) => play(by(id), (s, i) => { if (!i) for (const a of acts) act(by(id), s, a) }).burn
test('poison-message: more workers, a restart and an empty queue do not help, setting it aside does', () => { for (const a of ['more', 'boot', 'purge']) assert.ok(!alone('poison-message', a), a); assert.ok(alone('poison-message', 'aside')) })
test('poison-message: extra workers help once the message is out of the way', () => { assert.ok(burn('poison-message', 'aside', 'more') < burn('poison-message', 'aside')) })
test('lock-queue: cancelling alone comes back, more connections and a restart do not help', () => { for (const a of ['cancel', 'halt', 'conn', 'boot']) assert.ok(!alone('lock-queue', a), a); assert.ok(alone('lock-queue', 'halt', 'cancel')); assert.ok(alone('lock-queue', 'kill')) })
test('probe-spiral: more pods or a database restart do not help, the check does', () => { for (const a of ['more', 'db']) assert.ok(!alone('probe-spiral', a), a); assert.ok(alone('probe-spiral', 'probe')) })
test('stale-certificate: a new certificate does not help, and a restart costs more than a reload', () => { for (const a of ['order', 'two']) assert.ok(!alone('stale-certificate', a), a); assert.ok(alone('stale-certificate', 'reload') && alone('stale-certificate', 'boot')); assert.ok(burn('stale-certificate', 'boot') > burn('stale-certificate', 'reload')) })
test('old-address: only the old address helps', () => { for (const a of ['ttl', 'back', 'more']) assert.ok(!alone('old-address', a), a); assert.ok(burn('old-address', 'back') > burn('old-address', 'ttl')); assert.ok(alone('old-address', 'pass')) })
test('ports-gone: more ports or more servers alone lose to the peak', () => { for (const a of ['range', 'more', 'boot']) assert.ok(!alone('ports-gone', a), a); assert.ok(alone('ports-gone', 'reuse')) })
test('vanishing-rows: the replica has the same hole, and a restore needs the script stopped', () => { for (const a of ['stop', 'swap', 'side']) assert.ok(!alone('vanishing-rows', a), a); assert.ok(alone('vanishing-rows', 'stop', 'side')); assert.ok(alone('vanishing-rows', 'over')); assert.ok(burn('vanishing-rows', 'over') > 2 * burn('vanishing-rows', 'stop', 'side')) })
test('half-price: servers alone are not enough, a saved page or a slower campaign is', () => { for (const a of ['more', 'boot']) assert.ok(!alone('half-price', a), a); assert.ok(alone('half-price', 'saved')); const m = by('half-price'); assert.ok(play(m, (s, i) => { if (!i) m.dials![0].set(s, 20) }).won); assert.ok(!play(m, (s, i) => { if (!i) m.dials![0].set(s, 0) }).won) })
test('blank-graphs: memory, a restart or deleting data only buy time', () => { for (const a of ['mem', 'boot', 'wipe', 'drop']) assert.ok(!alone('blank-graphs', a), a); assert.ok(alone('blank-graphs', 'drop', 'mem')); assert.ok(alone('blank-graphs', 'drop', 'wipe')) })
test('green-tick: a rule added by hand is removed again, and old code rebuilds the database', () => { for (const a of ['hand', 'boot', 'old', 'pause']) assert.ok(!alone('green-tick', a), a); for (const a of [['hand', 'pause'], ['code']]) assert.ok(alone('green-tick', ...a), String(a)); assert.ok(burn('green-tick', 'old') > 15) })
test('there is an incident for every one of twenty days', () => assert.equal(new Set(sims.map(s => s.id)).size, 20))
