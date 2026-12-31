/** The games that run against the clock: Ship or stop, and Same network. Rush hour has its own file. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { rng } from '../drills/index.ts'
import { useKeys, useWidth } from '../hooks.ts'
import { useStore } from '../store.ts'
import { CANARY, points, releases, REST, ROUNDS, STEPS, sum, TOP, type Release } from './canary.ts'
import { gameById } from './catalog.ts'
import { ask, SECONDS, type Ask } from './network.ts'
import { blocks, fresh, Over, Steps, Why } from './Shell.tsx'

const pc = (v: number) => `${(v * 100).toFixed(1)}%`
export function ShipOrStop() {
  const game = gameById('ship-or-stop')!, [seed, setSeed] = useState(fresh), set = useMemo(() => releases(seed), [seed]), best = useStore().games[game.id]?.best
  const [on, setOn] = useState(false), [n, setN] = useState(0), [marks, setMarks] = useState<boolean[]>([]), [total, setTotal] = useState(0), [call, setCall] = useState<{ ship?: boolean; pts: number }>()
  const at = call ? marks.length - 1 : marks.length, x = set[at], live = on && !call && !!x
  const decide = (ship?: boolean) => { if (!live || !n) return; const right = ship !== undefined && ship !== x.bad, pts = points(right, n); setCall({ ship, pts }); setMarks([...marks, right]); setTotal(total + pts) }
  const step = useRef(() => {}); step.current = () => { if (document.hidden) return; if (n >= STEPS) decide(); else setN(n + 1) }
  useEffect(() => { if (!live) return; const t = setInterval(() => step.current(), 550); return () => clearInterval(t) }, [live, at])
  useKeys(k => { if (k === '1') decide(false); if (k === '2') decide(true) })
  if (!on) return <div className="stack g20 starter"><p className="ask">Each release first goes to 1 customer in 20. Watch how often it fails, next to the old version.</p><p>The old version fails 1 request in 100. A broken release fails more, and at first you cannot tell that from bad luck.</p><div className="row"><button className="go" onClick={() => setOn(true)}>Start the first release</button><span className="quiet">{best === undefined ? 'Eight releases, about two minutes.' : `Your best is ${best}.`}</span></div></div>
  if (!x) return <Over game={game} score={total} say={total >= TOP * 0.85 ? 'You read noise like a professional' : marks.filter(Boolean).length === ROUNDS ? 'All correct. Next time, trust it a little sooner' : total >= TOP * 0.6 ? 'Good calls' : 'Bad luck looks a lot like a bug'} marks={blocks(marks)} again={() => { setSeed(fresh()); setN(0); setMarks([]); setTotal(0); setCall(undefined) }} />
  const a = sum(x.a, n), b = sum(x.b, n)
  return <div className="stack g20"><div className="row apart"><p className="ask">Release {at + 1}: {x.name}</p><Steps marks={marks} of={ROUNDS} /></div>
    <div className="trial night"><div className="row apart"><p><b className="time">{n ? pc(a / (n * CANARY)) : 'Waiting'}</b><span>of new version requests fail: {a} of {n * CANARY}</span></p><p><b className="time dimmer">{n ? pc(b / (n * REST)) : 'Waiting'}</b><span>of old version requests fail</span></p></div><Trial x={x} n={n} /></div>
    {call ? <Why ok={marks[at]} last={marks.length === ROUNDS} next={() => { setCall(undefined); setN(0) }} text={`${call.ship === undefined ? 'You ran out of time, and the next team needs the pipeline. ' : ''}${x.bad ? `Broken: it fails ${pc(x.rate)} of requests.` : 'Fine: it fails 1.0%, like the old version. The rest was chance.'} ${call.pts ? `${call.pts} points after ${(n * CANARY).toLocaleString('en')} requests.` : 'No points.'}`} />
      : <div className="calls two2"><button disabled={!n} onClick={() => decide(false)}>Roll it back<kbd>1</kbd></button><button disabled={!n} onClick={() => decide(true)}>Ship to everyone<kbd>2</kbd></button></div>}</div>
}
function Trial({ x, n }: { x: Release; n: number }) {
  const [ref, W] = useWidth<SVGSVGElement>(), H = 190, top = 0.08, X = (i: number) => 40 + (i / STEPS) * (W - 48), Y = (v: number) => H - 6 - (Math.min(v, top) / top) * (H - 18)
  const line = (d: number[], per: number) => Array.from({ length: Math.min(n, STEPS) }, (_, i) => `${i ? 'L' : 'M'}${X(i + 1).toFixed(1)} ${Y(sum(d, i + 1) / ((i + 1) * per)).toFixed(1)}`).join('')
  return <svg ref={ref} style={{ height: H }} className="trialchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Share of failed requests so far, new version and old version">
    {[0, 0.02, 0.04, 0.06, 0.08].map(v => <g key={v}><path d={`M40 ${Y(v)}H${W}`} className="grid" /><text x="32" y={Y(v) + 4} textAnchor="end">{v * 100}%</text></g>)}
    <path d={line(x.b, REST)} className="old" /><path d={line(x.a, CANARY)} className="new" />{n > 0 && <circle cx={X(n)} cy={Y(sum(x.a, n) / (n * CANARY))} r="6" />}</svg>
}

export function SameNetwork() {
  const game = gameById('same-network')!, best = useStore().games[game.id]?.best, r = useRef(rng(1)), [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready'), [left, setLeft] = useState(SECONDS), [n, setN] = useState(0), [ok, setOk] = useState(0), [no, setNo] = useState(0), [q, setQ] = useState<Ask>(), [last, setLast] = useState<{ q: Ask; right: boolean }>()
  const go = () => { r.current = rng(fresh()); setQ(ask(r.current, 0)); setN(0); setOk(0); setNo(0); setLeft(SECONDS); setLast(undefined); setPhase('run') }
  useEffect(() => { if (phase !== 'run') return; const t = setInterval(() => { if (!document.hidden) setLeft(x => x - 1) }, 1000); return () => clearInterval(t) }, [phase])
  useEffect(() => { if (left <= 0) setPhase('over') }, [left])
  const say = (yes: boolean) => { if (phase !== 'run' || !q) return; const right = yes === q.yes; if (right) setOk(ok + 1); else setNo(no + 1); setLast({ q, right }); setN(n + 1); setQ(ask(r.current, n + 1)) }
  useKeys(k => { if (k === '1') say(true); if (k === '2') say(false) })
  if (phase === 'ready') return <div className="stack g20 starter"><p className="ask">10.0.3.77 is inside 10.0.2.0/23, because a /23 covers two blocks: 10.0.2 and 10.0.3.</p><p>The number after the slash says how many bits are fixed. A /24 fixes the first three numbers. Each step down doubles the range, and each step up halves it.</p><div className="row"><button className="go" onClick={go}>Start the minute</button><span className="quiet">{best === undefined ? 'The first four are easy.' : `Your best is ${best}.`}</span></div></div>
  if (phase === 'over' || !q) { const s = Math.max(0, ok - no); return <Over game={game} score={s} say={s >= 25 ? 'You think in binary' : s >= 14 ? 'Solid' : s >= 6 ? 'The odd sizes are the hard ones' : 'Slower is faster here'} again={go}><p className="small">{ok} right and {no} wrong.</p></Over> }
  return <div className="stack g20"><div className="row apart"><span className="time" role="timer">{left}s</span><span className="num">{ok} right, {no} wrong</span></div>
    <div className="net sun"><b>{q.ip}</b><span>inside</span><b>{q.net}</b><span>?</span></div>
    <div className="calls two2"><button onClick={() => say(true)}>Yes, inside<kbd>1</kbd></button><button onClick={() => say(false)}>No, outside<kbd>2</kbd></button></div>
    <p role="status" className={last ? (last.right ? 'good' : 'bad') : 'quiet'}>{last ? `${last.right ? 'Right' : 'No'}. ${last.q.net} runs from ${last.q.from} to ${last.q.to}${last.right ? '.' : `, and ${last.q.ip} is ${last.q.yes ? 'inside' : 'outside'}.`}` : 'Go.'}</p></div>
}
