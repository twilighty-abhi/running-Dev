import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../drills/index.ts'
import { alerts } from './alerts.ts'
import { games } from './catalog.ts'
import { puzzles } from './groups.ts'
import { badLines } from './lines.ts'
import { pair, waits } from './longer.ts'
import { orders } from './order.ts'
import { add, expert, LEN, MAX, score, start, step, type Rush } from './rush.ts'
import { answerOf, reaches, weak } from './weak.ts'

const play = (seed: number, f: (s: Rush) => void) => { const s = start(seed); do f(s); while (!step(s)); return s }
test('rush hour: an expert does well on every lunch', () => { for (let i = 1; i < 40; i++) assert.ok(score(play(i, expert)) >= 80, `seed ${i}: ${score(play(i, expert))}`) })
test('rush hour: doing nothing and buying everything both lose clearly', () => { for (let i = 1; i < 40; i++) {
  const none = score(play(i, () => {})), all = score(play(i, s => { if (s.boxes.length < MAX) add(s) }))
  assert.ok(none < 60, `nothing: ${none}`); assert.ok(all < 72, `everything: ${all}`) } })
test('rush hour: the simple menu is not free', () => { for (let i = 1; i < 10; i++) assert.ok(score(play(i, s => { s.simple = true; expert(s) })) < score(play(i, expert))) })
test('rush hour lasts a minute', () => assert.equal(play(3, expert).t, LEN))
test('bad line: the answer is a line, and every file has a reason', () => { for (const f of badLines) { assert.ok(f.lines[f.bad], f.file); assert.ok(f.why.length > 60) } })
test('four by four: sixteen different words in every puzzle', () => { for (const p of puzzles) { assert.equal(p.groups.length, 4); assert.ok(p.groups.every(g => g[1].length === 4)); assert.equal(new Set(p.groups.flatMap(g => g[1].map(w => w.toLowerCase()))).size, 16) } })
test('weak link: exactly one box stops everything', () => { for (const w of weak) { assert.ok(reaches(w), w.t); const cuts = Object.keys(w.scene.nodes).filter(n => n !== w.from && !reaches(w, n)); assert.equal(cuts.length, 1, `${w.t}: ${cuts}`); assert.ok(answerOf(w)) } })
test('longer or shorter: pairs are never too close to call', () => { const r = rng(7); for (let i = 0; i < 500; i++) { const [a, b] = pair(r, i % 15, i % 3 ? i % waits.length : undefined), q = waits[a].s / waits[b].s; assert.ok(q >= 3 || q <= 1 / 3) } })
test('page or sleep: a round can mix all three answers', () => { for (const c of ['page', 'ticket', 'drop']) assert.ok(alerts.filter(a => a.a === c).length >= 6, c) })
test('in what order: no step appears twice', () => { for (const o of orders) assert.equal(new Set(o.steps).size, o.steps.length) })
test('every game has its own id', () => assert.equal(new Set(games.map(g => g.id)).size, games.length))
