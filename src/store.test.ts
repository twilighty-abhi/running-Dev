import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answer, budget, due, get, reset, weeks, type State } from './store.ts'

const at = (d: string) => new Date(d + 'T12:00').getTime()
const s = (days: string[], target = 3) => ({ ...get(), days, target }) as State
test('a new learner has a full budget', () => assert.deepEqual([budget(s([]), at('2027-01-06')).left, budget(s([]), at('2027-01-06')).spent], [3, false]))
test('missed sessions spend the budget and never go below zero', () => {
  const b = budget(s(['2026-12-14', '2026-12-21']), at('2027-01-06'))
  assert.equal(b.missed, 7); assert.equal(b.left, 0); assert.ok(b.spent)
})
test('weeks start on Monday', () => assert.equal(weeks(s(['2027-01-03', '2027-01-04']), at('2027-01-06'))[3].n, 1))
test('a wrong answer comes back the next day, a right one later', () => {
  reset(); answer('a', 70, true); answer('b', 70, false)
  const day = 864e5
  assert.deepEqual(due(get(), Date.now() + 1.1 * day).sort(), ['a', 'b'])
  assert.deepEqual(due(get()), [])
  answer('a', 90, true)
  assert.equal(get().cards.a.box, 0, 'answering again early does not skip ahead')
})
