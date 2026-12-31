/** The turn-based games. Each keeps its rules in the matching .ts file. */
import { useEffect, useMemo, useState } from 'react'
import { rng } from '../drills/index.ts'
import { useKeys } from '../hooks.ts'
import { SceneView } from '../scene/Scene.tsx'
import { alerts, type Call } from './alerts.ts'
import { daily, gameById } from './catalog.ts'
import { puzzles } from './groups.ts'
import { badLines } from './lines.ts'
import { pair, waits } from './longer.ts'
import { orders } from './order.ts'
import { blocks, Lives, Over, shuffle, Steps } from './Shell.tsx'
import { answerOf, weak } from './weak.ts'

const fresh = () => Math.floor(Math.random() * 1e9)
const good = (n: number, of: number) => (n === of ? 'A perfect round' : n >= of * 0.7 ? 'Good eye' : n >= of * 0.4 ? 'Getting there' : 'That one was rough')
const Why = ({ ok, text, next, last }: { ok: boolean; text: string; next: () => void; last: boolean }) => <div className={`why ${ok ? 'ok' : 'miss'}`} role="status"><div className="stack g8"><h2>{ok ? 'Yes' : 'Not that one'}</h2><p>{text}</p></div><button autoFocus className="go" onClick={next}>{last ? 'See the score' : 'Next'}</button></div>

export function BadLine() {
  const game = gameById('bad-line')!, N = 6, [seed, setSeed] = useState(fresh), set = useMemo(() => shuffle(badLines, rng(seed)).slice(0, N), [seed]), [marks, setMarks] = useState<boolean[]>([]), [pick, setPick] = useState<number>()
  const at = pick === undefined ? marks.length : marks.length - 1, f = set[at], again = () => { setSeed(fresh()); setMarks([]); setPick(undefined) }
  if (!f) { const n = marks.filter(Boolean).length; return <Over game={game} score={n} say={good(n, N)} marks={blocks(marks)} again={again} /> }
  return <div className="stack g20"><div className="row apart"><p className="ask">{f.story}</p><Steps marks={marks} of={N} /></div>
    <figure className="code file"><figcaption>{f.file}</figcaption><ol>{f.lines.map((l, i) => <li key={i}><button disabled={pick !== undefined} className={pick === undefined ? '' : i === f.bad ? 'found' : i === pick ? 'wrong' : 'rest'} onClick={() => { setPick(i); setMarks([...marks, i === f.bad]) }}>{l}</button></li>)}</ol></figure>
    {pick !== undefined ? <Why ok={pick === f.bad} text={f.why} last={marks.length === N} next={() => setPick(undefined)} /> : <p className="quiet">Click the line that will hurt.</p>}</div>
}

export function FourByFour() {
  const game = gameById('four-by-four')!, [no, setNo] = useState(() => daily(puzzles.length)), p = puzzles[no]
  const [words, setWords] = useState(() => shuffle(p.groups.flatMap(g => g[1]), rng(no + 99))), [sel, setSel] = useState<string[]>([]), [found, setFound] = useState<number[]>([]), [lives, setLives] = useState(4), [msg, setMsg] = useState(''), [tried, setTried] = useState<string[]>([])
  const load = (i: number) => { setNo(i); setWords(shuffle(puzzles[i].groups.flatMap(g => g[1]), rng(fresh()))); setSel([]); setFound([]); setLives(4); setMsg(''); setTried([]) }
  const over = found.length === 4 || !lives
  const flip = (w: string) => { setMsg(''); setSel(sel.includes(w) ? sel.filter(x => x !== w) : sel.length < 4 ? [...sel, w] : sel) }
  const guess = () => {
    const key = [...sel].sort().join(); if (tried.includes(key)) { setMsg('You already tried those four.'); return }
    const c = p.groups.map(g => g[1].filter(w => sel.includes(w)).length), i = c.indexOf(4); setTried([...tried, key])
    if (i >= 0) { setFound([...found, i]); setWords(words.filter(w => !sel.includes(w))); setSel([]); setMsg(`Yes: ${p.groups[i][0]}`) }
    else { setLives(lives - 1); setMsg(c.includes(3) ? 'So close. Three of them belong together.' : 'Those four do not belong together.') }
  }
  const rows = over ? [...found, ...[0, 1, 2, 3].filter(i => !found.includes(i))] : found
  return <div className="stack g20 four"><div className="row apart"><p className="ask">Find four groups of four.{no === daily(puzzles.length) ? " This is today's puzzle." : ''}</p><Lives n={lives} of={4} /></div>
    <div className="stack g8">{rows.map(i => <div key={i} className={`set s${i}`}><b>{p.groups[i][0]}</b><span>{p.groups[i][1].join(', ')}</span></div>)}
      {!over && <div className="tiles">{words.map(w => <button key={w} aria-pressed={sel.includes(w)} onClick={() => flip(w)}>{w}</button>)}</div>}</div>
    {over ? <Over game={game} score={lives} say={lives === 4 ? 'Without a single mistake' : lives ? 'Solved' : 'Out of lives, and now you know them'} again={() => load((no + 1) % puzzles.length)} />
      : <div className="row"><button className="go" disabled={sel.length !== 4} onClick={guess}>Check these four</button><button onClick={() => setWords(shuffle(words, rng(fresh())))}>Shuffle</button><button disabled={!sel.length} onClick={() => setSel([])}>Clear</button><span role="status" className="num">{msg}</span></div>}</div>
}

const CALLS: [Call, string, string][] = [['page', 'Wake someone', '1'], ['ticket', 'Leave it until morning', '2'], ['drop', 'Delete this alert', '3']]
export function PageOrSleep() {
  const game = gameById('page-or-sleep')!, N = 10, [seed, setSeed] = useState(fresh), [marks, setMarks] = useState<boolean[]>([]), [pick, setPick] = useState<Call>()
  const set = useMemo(() => { const r = rng(seed), by = (c: Call, n: number) => shuffle(alerts.filter(a => a.a === c), r).slice(0, n); return shuffle([...by('page', 4), ...by('ticket', 3), ...by('drop', 3)], r) }, [seed])
  const at = pick === undefined ? marks.length : marks.length - 1, a = set[at], choose = (c: Call) => { if (pick === undefined && a) { setPick(c); setMarks([...marks, c === a.a]) } }
  useKeys(k => { const c = CALLS.find(x => x[2] === k); if (c) choose(c[0]) })
  if (!a) { const n = marks.filter(Boolean).length; return <Over game={game} score={n} say={n === N ? 'Everyone slept who could' : good(n, N)} marks={blocks(marks)} again={() => { setSeed(fresh()); setMarks([]); setPick(undefined) }} /> }
  return <div className="stack g20 pager"><div className="row apart"><p className="ask">What does this alert deserve?</p><Steps marks={marks} of={N} /></div>
    <div className="alert night" key={at}><span className="time">{`03:${String(4 + at * 5).padStart(2, '0')}`}</span><h2>{a.t}</h2><p className="quiet">{a.more}</p></div>
    <div className="calls">{CALLS.map(([c, t, k]) => <button key={c} disabled={pick !== undefined} className={pick === undefined ? '' : c === a.a ? 'yes' : c === pick ? 'no' : 'dim'} onClick={() => choose(c)}>{t}<kbd>{k}</kbd></button>)}</div>
    {pick && <Why ok={pick === a.a} text={`${pick === a.a ? '' : `${CALLS.find(c => c[0] === a.a)![1]}. `}${a.why}`} last={marks.length === N} next={() => setPick(undefined)} />}</div>
}

export function WeakLink() {
  const game = gameById('weak-link')!, N = weak.length, [marks, setMarks] = useState<boolean[]>([]), [pick, setPick] = useState<string>()
  const at = pick === undefined ? marks.length : marks.length - 1, w = weak[at], bad = w && answerOf(w)
  const scene = useMemo(() => { if (!w || !pick) return w?.scene; return { nodes: { ...w.scene.nodes, [bad!]: { ...w.scene.nodes[bad!], s: 'down' as const } }, links: w.scene.links!.map(([a, b]) => [a, b, a === bad || b === bad ? 'cut' : 'idle'] as [string, string, 'cut' | 'idle']) } }, [w, pick, bad])
  if (!w || !scene) { const n = marks.filter(Boolean).length; return <Over game={game} score={n} say={good(n, N)} marks={blocks(marks)} again={() => { setMarks([]); setPick(undefined) }} /> }
  return <div className="stack g20"><div className="row apart"><p className="ask">{w.ask}</p><Steps marks={marks} of={N} /></div>
    <SceneView scene={scene} label={w.t} onSelect={id => { if (pick === undefined && id !== w.from) { setPick(id); setMarks([...marks, id === bad]) } }} selected={pick} />
    {pick ? <Why ok={pick === bad} text={`${pick === bad ? '' : `It is the ${w.scene.nodes[bad!].n}. `}${w.why}`} last={marks.length === N} next={() => setPick(undefined)} /> : <p className="quiet">Click a box to switch it off.</p>}</div>
}

export function InWhatOrder() {
  const game = gameById('in-what-order')!, N = 3, [seed, setSeed] = useState(fresh), [marks, setMarks] = useState<boolean[]>([]), [n, setN] = useState(0), [slips, setSlips] = useState(0), [wrong, setWrong] = useState<string>()
  const set = useMemo(() => shuffle(orders, rng(seed)).slice(0, N), [seed]), o = set[marks.length], bag = useMemo(() => (o ? shuffle(o.steps, rng(seed + marks.length)) : []), [o, seed, marks.length])
  if (!o) { const k = marks.filter(Boolean).length; return <Over game={game} score={k} say={k === N ? 'You know how this works' : good(k, N)} marks={blocks(marks)} again={() => { setSeed(fresh()); setMarks([]); setN(0); setSlips(0) }} /> }
  const full = n === o.steps.length, tap = (x: string) => { if (x === o.steps[n]) { setN(n + 1); setWrong(undefined) } else { setSlips(slips + 1); setWrong(x) } }
  return <div className="stack g20"><div className="row apart"><p className="ask">{o.t}</p><Steps marks={marks} of={N} /></div>
    <div className="two sorts"><ol className="done">{o.steps.map((x, i) => <li key={x} className={i < n ? 'placed' : ''}>{i < n ? x : i === n ? 'What happens next?' : ''}</li>)}</ol>
      <div className="stack g8">{full ? <Why ok={!slips} text={`${slips ? `${slips} ${slips === 1 ? 'slip' : 'slips'}. ` : ''}${o.why}`} last={marks.length === N - 1} next={() => { setMarks([...marks, !slips]); setN(0); setSlips(0) }} />
        : <><p className="quiet">{o.hint}</p><div className="opts">{bag.filter(x => o.steps.indexOf(x) >= n).map(x => <button key={x} className={wrong === x ? 'shake' : ''} onClick={() => tap(x)}>{x}</button>)}</div><p role="status" className="bad">{wrong ? 'Something else comes first.' : ''}</p></>}</div></div></div>
}

export function Longer() {
  const game = gameById('longer-or-shorter')!, [seed, setSeed] = useState(fresh), r = useMemo(() => rng(seed), [seed]), [run, setRun] = useState(0), [q, setQ] = useState(() => pair(rng(seed), 0)), [pick, setPick] = useState<number>(), [over, setOver] = useState(false)
  useEffect(() => { setQ(pair(r, 0)); setRun(0); setPick(undefined); setOver(false) }, [r])
  const big = waits[q[0]].s > waits[q[1]].s ? q[0] : q[1], ok = pick === big
  if (over) return <Over game={game} score={run} say={run >= 10 ? 'You could teach this' : run >= 5 ? 'A good feel for time' : 'Time is stranger than it looks'} again={() => setSeed(fresh())}><p className="small">{waits[big].n}: {waits[big].show}.</p></Over>
  return <div className="stack g20"><div className="row apart"><p className="ask">Which one takes longer?</p><span className="num">{run} in a row</span></div>
    <div className="duel">{q.map((i, k) => <button key={`${i}-${k}`} disabled={pick !== undefined} className={pick === undefined ? '' : i === big ? 'yes' : 'no'} onClick={() => { setPick(i); if (i === big) setRun(run + 1) }}><b>{waits[i].n}</b><span aria-hidden={pick === undefined}>{pick === undefined ? '?' : waits[i].show}</span></button>)}</div>
    {pick !== undefined && <div role="status"><button autoFocus className="go" onClick={() => { if (!ok) setOver(true); else { setQ(pair(r, run, q[1])); setPick(undefined) } }}>{ok ? 'Right. Next one' : 'Not this time. See the score'}</button></div>}</div>
}
