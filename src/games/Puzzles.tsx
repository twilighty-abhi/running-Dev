/** Puzzles with room to think: Find the change, Fit them in, and Cold case. */
import { useMemo, useState } from 'react'
import { rng } from '../drills/index.ts'
import { begin, canTest, hunts, open, probe, type Search } from './bisect.ts'
import { cases, points } from './cases.ts'
import { gameById } from './catalog.ts'
import { levels, refuse, solve, used, type Place } from './pack.ts'
import { blocks, fresh, good, Over, shuffle, Steps, Why } from './Shell.tsx'

export function FindTheChange() {
  const game = gameById('find-the-change')!, N = hunts.length, [marks, setMarks] = useState<boolean[]>([]), [seed, setSeed] = useState(fresh), h = hunts[marks.length], [s, setS] = useState<Search>(() => begin(hunts[0], seed)), [seen, setSeen] = useState<Record<number, boolean>>({})
  const load = (i: number, sd = seed) => { setSeen({}); if (hunts[i]) setS(begin(hunts[i], sd + i)) }
  if (!h) { const k = marks.filter(Boolean).length; return <Over game={game} score={k} say={k === N ? 'Halving is a habit now' : good(k, N)} marks={blocks(marks)} again={() => { const sd = fresh(); setSeed(sd); setMarks([]); load(0, sd) }} /> }
  const left = open(s), found = left.length === 1, out = !found && s.used >= h.tests, done = found || out
  const test = (i: number) => { setSeen({ ...seen, [i]: i >= s.first }); setS(probe(s, i)) }
  return <div className="stack g20"><div className="row apart"><p className="ask">{h.story}</p><Steps marks={marks} of={N} /></div>
    <div className="row apart"><span className="num">{h.tests - s.used} {h.tests - s.used === 1 ? 'test' : 'tests'} left</span><span className="num" role="status">{found ? 'One left' : `${left.length} commits can still be the one`}</span></div>
    <div className={`commits${h.n > 40 ? ' many' : ''}`}>{Array.from({ length: h.n }, (_, i) => {
      const last = i === h.n - 1, st = done && i === s.first ? 'culprit' : s.skip.has(i) ? 'nobuild' : seen[i] === true || (last && !(i in seen)) ? 'fails' : seen[i] === false ? 'works' : i < s.lo || i > s.hi ? 'out' : ''
      return <button key={i} className={st} disabled={done || !canTest(s, i)} aria-label={`Commit ${i + 1}${{ culprit: ', the culprit', nobuild: ', does not build', fails: ', fails', works: ', works', out: ', ruled out' }[st as string] ?? ''}`} onClick={() => test(i)}>{h.n > 40 ? '' : i + 1}</button>
    })}</div>
    <ul className="legend"><li><i className="k-open" />Can be the one</li><li><i className="k-works" />Works</li><li><i className="k-fails" />Fails</li>{h.broken > 0 && <li><i className="k-nobuild" />Does not build</li>}</ul>
    {done ? <Why ok={found} last={marks.length === N - 1} next={() => { load(marks.length + 1); setMarks([...marks, found]) }} text={found ? `Commit ${s.first + 1}, in ${s.used} ${s.used === 1 ? 'test' : 'tests'}. Each test in the middle rules out half, so twice as many commits cost one more test. Git does this for you: git bisect.` : `It was commit ${s.first + 1}. Test the one in the middle of what is left: whatever the answer, half of them are out.`} />
      : <p className="quiet">The last commit fails. Click one to test it.</p>}</div>
}

export function FitThemIn() {
  const game = gameById('fit-them-in')!, N = levels.length, [marks, setMarks] = useState<boolean[]>([]), l = levels[marks.length], [p, setP] = useState<Place>({}), [sel, setSel] = useState<string>(), [msg, setMsg] = useState(''), [gave, setGave] = useState(false)
  if (!l) { const k = marks.filter(Boolean).length; return <Over game={game} score={k} say={k === N ? 'The scheduler could learn from you' : good(k, N)} marks={blocks(marks)} again={() => { setMarks([]); setP({}); setSel(undefined); setMsg(''); setGave(false) }} /> }
  const todo = l.pods.filter(x => p[x.id] === undefined), cur = todo.find(x => x.id === sel) ?? todo[0], done = !todo.length
  const put = (n: number) => { if (!cur) return; const no = refuse(l, p, cur, n); if (no) { setMsg(no); return } setMsg(''); setP({ ...p, [cur.id]: n }); setSel(undefined) }
  const take = (id: string) => { const q = { ...p }; delete q[id]; setP(q); setSel(id); setMsg('') }
  return <div className="stack g20"><div className="row apart"><p className="ask">{l.story}</p><Steps marks={marks} of={N} /></div>
    {!done && <div className="pods" role="group" aria-label="Pods to place">{todo.map(x => <button key={x.id} aria-pressed={x === cur} onClick={() => { setSel(x.id); setMsg('') }}><b>{x.app}</b><span>{x.cpu} CPU, {x.mem} GB</span></button>)}</div>}
    <div className="machines">{l.nodes.map((c, n) => { const u = used(l, p, n); return <section key={n} className="machine" aria-label={`Machine ${n + 1}`}>
      <h2>Machine {n + 1}</h2>
      {([['CPU', u.cpu, c.cpu, ''], ['Memory', u.mem, c.mem, ' GB']] as const).map(([t, a, b, w]) => <div key={t} className="fill"><span>{t}</span><span className="num">{a} of {b}{w}</span><i style={{ '--f': a / b } as React.CSSProperties} className={a === b ? 'full' : ''} /></div>)}
      <div className="held">{l.pods.filter(x => p[x.id] === n).map(x => <button key={x.id} disabled={done} aria-label={`${x.app} ${x.cpu}, ${x.mem} GB: take it out`} onClick={() => take(x.id)}>{x.app}{' '}<small>{x.cpu}, {x.mem} GB</small></button>)}</div>
      {!done && <button className="drop" onClick={() => put(n)}>Put {cur!.app} here</button>}
    </section> })}</div>
    {done ? <Why ok={!gave} last={marks.length === N - 1} next={() => { setMarks([...marks, !gave]); setP({}); setSel(undefined); setGave(false) }} text={(gave ? 'This is one way to do it. ' : '') + l.why} />
      : <div className="row"><button disabled={!Object.keys(p).length} onClick={() => { setP({}); setMsg('') }}>Empty all machines</button><button onClick={() => { setGave(true); setP(solve(l)!); setMsg('') }}>Show me</button><span role="status" className="bad">{msg}</span></div>}</div>
}

export function ColdCase() {
  const game = gameById('cold-case')!, N = 3, [seed, setSeed] = useState(fresh), set = useMemo(() => shuffle(cases, rng(seed)).slice(0, N), [seed]), [marks, setMarks] = useState<boolean[]>([]), [total, setTotal] = useState(0), [seen, setSeen] = useState<number[]>([]), [pick, setPick] = useState<number>()
  const c = set[pick === undefined ? marks.length : marks.length - 1]
  if (!c) return <Over game={game} score={total} say={total >= 26 ? 'You ask the right question first' : total >= 18 ? 'Solved, with a few detours' : 'The trail went cold'} marks={blocks(marks)} again={() => { setSeed(fresh()); setMarks([]); setTotal(0); setSeen([]); setPick(undefined) }} />
  const worth = points(true, seen.length), accuse = (i: number) => { setPick(i); const ok = i === c.a; setMarks([...marks, ok]); setTotal(total + points(ok, seen.length)) }
  return <div className="stack g20"><div className="row apart"><p className="ask">{c.story}</p><Steps marks={marks} of={N} /></div>
    <div className="lab flip detective"><div className="stack g8"><h2 className="h3">Look at</h2>{c.clues.map(([cmd, out], i) => seen.includes(i) || pick !== undefined ? <figure key={i} className={`code clue${pick !== undefined && i === c.tell ? ' tell' : ''}`}><figcaption>{cmd}{seen.includes(i) ? '' : ' (you did not look)'}</figcaption><pre>{out}</pre></figure> : <button key={i} className="cmd" onClick={() => setSeen([...seen, i])}>{cmd}</button>)}</div>
      <div className="stack g20"><div className="stack g8"><h2 className="h3">What was it?</h2>{pick === undefined && <p className="quiet" role="status">{seen.length} {seen.length === 1 ? 'clue' : 'clues'} seen. Right now this case is worth {worth} points.</p>}<div className="opts">{c.suspects.map((x, i) => <button key={x} disabled={pick !== undefined || !seen.length} className={pick === undefined ? '' : i === c.a ? 'yes' : i === pick ? 'no' : ''} onClick={() => accuse(i)}>{x}</button>)}</div></div>
        {pick !== undefined && <Why ok={pick === c.a} text={c.why} last={marks.length === N} next={() => { setPick(undefined); setSeen([]) }} />}</div></div></div>
}
