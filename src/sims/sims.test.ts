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
