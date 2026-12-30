import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drills, rng } from './index.ts'
for (const d of drills) test(`${d.id}: 200 rounds give sane, repeatable questions`, () => {
  for (let i = 0; i < 200; i++) {
    const a = d.round(rng(i))
    assert.ok(a.length >= 3)
    assert.deepEqual(a, d.round(rng(i)))
    for (const q of a) { assert.ok(Number.isFinite(q.answer) && q.answer > 0, q.q); assert.ok(q.within >= 1 && q.work.length > 0); assert.ok(!/NaN|undefined|Infinity/.test(q.q + q.work.join())) }
  }
})
