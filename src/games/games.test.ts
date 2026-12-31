import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../drills/index.ts'
import { alerts } from './alerts.ts'
import { begin, canTest, hunts, middle, open, probe } from './bisect.ts'
import { evidence, points, releases, STEPS, TOP, type Release } from './canary.ts'
import { cases } from './cases.ts'
import { games } from './catalog.ts'
import { puzzles } from './groups.ts'
import { badLines } from './lines.ts'
import { ask, inside, num } from './network.ts'
import { firstFit, levels, solve, used } from './pack.ts'
import { needs } from './sizes.ts'
import { begin as start12, cards, choose, over, score as score12, type Quarter } from './weeks.ts'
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
test('ship or stop: deciding on the evidence wins, and waiting or guessing does not', () => {
  const run = (f: (x: Release, n: number) => boolean | undefined) => { let t = 0; for (let s = 1; s <= 60; s++) for (const x of releases(s)) { let n = 1, c; while ((c = f(x, n)) === undefined && n < STEPS) n++; t += points(c !== undefined && c !== x.bad, n) } return t / 60 / TOP }
  const wise = run((x, n) => { const e = evidence(x, n); return e > 2.5 ? false : e < -2.5 ? true : undefined }), wait = run((x, n) => (n < STEPS ? undefined : evidence(x, n) < 0)), hope = run(() => true)
  assert.ok(wise > 0.8, `wise ${wise}`); assert.ok(wait < 0.6, `wait ${wait}`); assert.ok(hope < 0.6, `hope ${hope}`)
})
test('ship or stop: half of the releases are bad', () => { for (let s = 1; s < 20; s++) assert.equal(releases(s).filter(x => x.bad).length, 4) })
test('same network: the answer, the range and the address agree', () => { const r = rng(5); for (let i = 0; i < 4000; i++) { const q = ask(r, i % 20); assert.equal(inside(q.ip, q.net), q.yes, `${q.ip} ${q.net}`); assert.equal(num(q.ip) >= num(q.from) && num(q.ip) <= num(q.to), q.yes) } assert.ok(inside('10.0.3.77', '10.0.2.0/23')) })
test('find the change: halving always finds it within the tests allowed', () => { for (const h of hunts) for (let i = 1; i < 300; i++) { let s = begin(h, i); while (s.used < h.tests && open(s).length > 1) { const m = middle(s); assert.ok(canTest(s, m)); s = probe(s, m) } assert.deepEqual(open(s), [s.first], h.story) } })
test('find the change: going one by one does not', () => { let lost = 0; for (let i = 1; i < 100; i++) { let s = begin(hunts[2], i); while (s.used < hunts[2].tests && open(s).length > 1) s = probe(s, s.lo); if (open(s).length > 1) lost++ } assert.ok(lost > 80) })
test('fit them in: every level can be solved, and the last two not by luck', () => { for (const l of levels) { const p = solve(l)!; assert.ok(p, l.story); l.nodes.forEach((c, n) => { const u = used(l, p, n); assert.ok(u.cpu <= c.cpu && u.mem <= c.mem) }) } for (const l of levels.slice(3)) assert.equal(firstFit(l), undefined) })
test('cold case: the answer and the telling clue exist', () => { for (const c of cases) { assert.ok(c.suspects[c.a] && c.clues[c.tell], c.t); assert.equal(c.suspects.length, 4); assert.ok(c.clues.length >= 5) } })
test('twelve weeks: thinking ahead gets you through, always saying the same does not', () => {
  const run = (f: (q: Quarter) => 'a' | 'b') => { let made = 0; for (let i = 1; i <= 200; i++) { let q = start12(i); while (!over(q)) q = choose(q, f(q)); if (!q.out) made++; assert.ok(score12(q) >= 0 && score12(q) <= 100) } return made / 200 }
  const worth = (q: Quarter, s: 'a' | 'b') => Math.min(...q.m.map((v, i) => Math.min(70, v + q.card[s].fx[i]))) * 3 + q.card[s].fx.reduce((a, b) => a + b, 0) - (q.card[s].later ? 25 : 0)
  assert.ok(run(q => (worth(q, 'a') >= worth(q, 'b') ? 'a' : 'b')) > 0.95); assert.ok(run(() => 'a') < 0.35); assert.ok(run(() => 'b') < 0.1)
})
test('twelve weeks: every follow-up exists', () => { for (const c of cards) for (const s of [c.a, c.b]) if (s.later) assert.ok(cards.some(x => x.id === s.later && x.only), s.later) })
test('big enough: a round can offer every size', () => { for (const [a, n] of [[0, 3], [1, 2], [2, 2], [3, 1]]) assert.ok(needs.filter(x => x.a === a).length >= n) })
