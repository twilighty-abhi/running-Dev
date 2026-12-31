import { useEffect, useMemo, useRef, useState } from 'react'
import { useKeys } from '../hooks.ts'
import { SceneView } from '../scene/Scene.tsx'
import { get, useStore } from '../store.ts'
import type { Scene, SceneNode } from '../types.ts'
import { gameById } from './catalog.ts'
import { add, BOOT, drop, EACH, LEN, MAX, room, score, start, step, TPS, up } from './rush.ts'
import { Over } from './Shell.tsx'

/** Where each server stands: two rows of five, along the road. */
const spot = (i: number): [number, number] => [5.7 + Math.floor(i / 2) * 1.75, i % 2 ? 12 : 5]
const clock = (t: number) => { const m = 12 * 60 + Math.floor((t / LEN) * 120); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }
const base: Scene = { nodes: { u: { k: 'people', at: [1, 8], n: 'Hungry people' }, lb: { k: 'lb', at: [3.3, 8], n: 'Load balancer' }, kit: { k: 'area', at: [9.2, 8], size: [9, 14.4], n: 'Your servers' }, db: { k: 'db', at: [15.1, 8], n: 'Orders' } }, links: [] }
const all: Scene = { nodes: { ...base.nodes, ...Object.fromEntries(Array.from({ length: MAX }, (_, i) => [`s${i}`, { k: 'server', at: spot(i) } as SceneNode])) }, links: [] }

export function Rush({ intro }: { intro?: React.ReactNode }) {
  const game = gameById('rush-hour')!, s = useRef(start(7)), [, paint] = useState(0), [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready'), slots = useRef(new Map<number, number>()), best = useStore().games['rush-hour']?.best
  const go = () => { s.current = start(1 + Math.floor(Math.random() * 1e6)); slots.current.clear(); setPhase('run') }
  useEffect(() => {
    if (phase !== 'run') return
    const t = setInterval(() => { if (document.hidden) return; const end = step(s.current); paint(n => n + 1); if (end) setPhase('over') }, 1000 / TPS)
    return () => clearInterval(t)
  }, [phase])
  const idle = useMemo<Scene>(() => ({ nodes: { ...base.nodes, ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(i => [`s${i}`, { k: 'server', at: spot(i) } as SceneNode])) }, links: [['u', 'lb'], ['lb', 'db']] }), [])
  const r = s.current, live = phase === 'run', cap = room(r), busy = r.demand / Math.max(cap, 1), n = up(r).length, booting = r.boxes.filter(b => !b.dead && b.ready > r.t).length
  const act = (f: typeof add) => { if (live) { f(r); paint(x => x + 1) } }, menu = () => { if (live) { r.simple = !r.simple; paint(x => x + 1) } }
  useKeys((k, e) => { if (!live) return; if (k === 'ArrowUp') { e.preventDefault(); act(add) } if (k === 'ArrowDown') { e.preventDefault(); act(drop) } if (k === 'm') menu() })
  // Each server keeps its place while it lives.
  for (const id of [...slots.current.keys()]) if (!r.boxes.some(b => b.id === id)) slots.current.delete(id)
  for (const b of r.boxes) if (!slots.current.has(b.id)) { const used = new Set(slots.current.values()); let i = 0; while (used.has(i)) i++; slots.current.set(b.id, i) }
  const state = (b: (typeof r.boxes)[number]) => (b.dead ? 'down' : b.ready > r.t ? 'ghost' : busy > 1 ? 'hot' : 'ok')
  const key = r.boxes.map(b => `${b.id}:${slots.current.get(b.id)}:${state(b)}`).join() + (busy > 1)
  const scene = useMemo<Scene>(() => ({
    nodes: { ...base.nodes, ...Object.fromEntries(r.boxes.map(b => [`s${b.id}`, { k: 'server', at: spot(slots.current.get(b.id)!), s: state(b), tag: b.dead ? 'died' : b.ready > r.t ? 'starting' : busy > 1 ? 'too busy' : undefined } as SceneNode])) },
    links: [['u', 'lb', busy > 1 ? 'bad' : 'flow'], ['lb', 'db', busy > 1 ? 'bad' : 'flow']],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [key])
  const sc = score(r), lostShare = r.came ? (r.lost / r.came) * 100 : 0
  return <div className="rush">
    <div className="field">
      <SceneView straight scene={phase === 'ready' ? idle : scene} fit={[all]} label={`${n} servers running, ${booting} starting. ${busy > 1 ? 'Too busy, orders are failing.' : 'Coping.'}`} />
    </div>
    <div className="desk white">
      {phase === 'ready' && <div className="stack g20">{intro ?? <><h2>Lunch is coming</h2><p className="quiet">You start with two servers. Add more as the crowd grows, and let them go when it leaves. {game.how}</p></>}<button className="go" onClick={go}>Start lunch</button><p className="small quiet">One minute. {best !== undefined ? `Your best is ${best}%.` : 'No sign-up, nothing to install.'}</p></div>}
      {phase !== 'ready' && <>
        <div className="row apart"><span className="time">{clock(r.t)}</span><span className={busy > 1 ? 'bad num' : 'num'}>{busy > 1 ? `${Math.round((1 - r.served / r.demand) * 100)}% of orders failing` : `${Math.round(busy * 100)}% busy`}</span></div>
        <Graph h={r.h} />
        <p className="note" role="status">{r.note}</p>
        <div className="pads"><button onClick={() => act(drop)} disabled={!live || n + booting <= 1} aria-label="Remove a server">−</button><span><b>{n}</b> {n === 1 ? 'server' : 'servers'}{booting > 0 && <small> +{booting}</small>}</span><button className="go" onClick={() => act(add)} disabled={!live || n + booting >= MAX} aria-label="Add a server">+</button></div>
        <button aria-pressed={r.simple} disabled={!live} onClick={menu}>{r.simple ? 'Back to the full menu' : 'Serve a simple menu'}</button>
        <dl className="till"><div><dt>Earned</dt><dd>${Math.round(r.money)}</dd></div><div><dt>Orders lost</dt><dd className={lostShare > 5 ? 'bad' : ''}>{lostShare.toFixed(0)}%</dd></div></dl>
      </>}
    </div>
    {phase === 'over' && <Over game={game} score={sc} again={go} say={sc >= 85 ? 'That was a calm lunch' : lostShare > 8 ? 'A lot of people went hungry' : sc >= 70 ? 'Lunch was served' : 'Too many servers stood idle'}><p className="small">{lostShare > 8 ? `You lost ${lostShare.toFixed(0)}% of all orders. A new server takes ${BOOT / TPS} seconds, so it has to start before you need it.` : 'You kept the shop open. The rest of the score is servers that stood idle.'} The course calls this headroom.</p></Over>}
  </div>
}
function Graph({ h }: { h: [number, number, number][] }) {
  const W = 320, H = 120, top = 11 * EACH, X = (i: number) => (i / LEN) * W, Y = (v: number) => H - (Math.min(v, top) / top) * H, line = (k: 0 | 1 | 2) => h.map((q, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(q[k]).toFixed(1)}`).join('')
  const calm = get().calm
  return <svg className="graph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Demand and what your servers can carry" data-calm={calm}>
    <path className="cap" d={`${line(2)}L${X(h.length - 1)} ${H}L0 ${H}Z`} /><path className="want" d={line(0)} /><circle cx={X(h.length - 1)} cy={Y(h.at(-1)![0])} r="4.5" />
    <text x={W - 8} y="17" textAnchor="end">Blue is room, black is demand</text>
  </svg>
}
