import { useEffect, useRef, useState } from 'react'
import { useCalm, useWidth } from '../hooks.ts'
import { ARM, average, PLANS, release, type Bug } from './rollout.ts'

const TOLD: Record<Bug, string> = { none: '', fast: 'The bug showed within two minutes.', slow: 'The bug took 20 minutes to show.', arm: 'Only ARM machines crashed.' }
interface Pt { plan: number; wait: number; arm: boolean; damage: number; hours: number }
export default function RolloutLab() {
  const calm = useCalm(), [plan, setPlan] = useState(1), [wait, setWait] = useState(10), [arm, setArm] = useState(false)
  const [on, setOn] = useState<number[]>([]), [hurt, setHurt] = useState<number[]>([]), [msg, setMsg] = useState('Version 1 is running everywhere.'), [pts, setPts] = useState<Pt[]>([])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const ship = () => {
    clearTimeout(timer.current); setHurt([]); setMsg('Version 2 is going out.')
    const n = Math.random(), bug: Bug = n < 0.6 ? 'none' : (['fast', 'slow', 'arm'] as const)[Math.floor(((n - 0.6) / 0.4) * 3)], r = release(PLANS[plan].waves, wait, arm, bug)
    const next = (i: number) => {
      if (i < r.frames.length) { setOn(r.frames[i]); timer.current = setTimeout(() => next(i + 1), calm ? 60 : 600) }
      else { setHurt(r.hurt); setMsg(r.rolledBack ? `${TOLD[bug]} You rolled back with ${r.hurt.length} location${r.hurt.length > 1 ? 's' : ''} affected, for ${Math.round(r.damage)} location-minutes of errors.` : r.hours < 0.1 ? 'A clean release, and it reached everyone at once. You got lucky.' : `A clean release. The last wave went out after ${r.hours.toFixed(1)} hours.`) }
    }
    next(0)
  }
  const many = () => {
    const a = average(PLANS[plan].waves, wait, arm), p = { plan, wait, arm, ...a }
    setPts([...pts.filter(q => !(q.plan === plan && q.wait === wait && q.arm === arm)), p].slice(-6))
    setMsg(`On average this plan does ${a.damage.toFixed(0)} location-minutes of damage per release, and a clean release takes ${a.hours.toFixed(1)} hours to reach everyone.`)
  }
  return <div className="lab">
    <div className="stack g28">
      <div className="stack g8"><p className="h3" id="wv">Locations in each wave</p><div className="opts" role="group" aria-labelledby="wv">{PLANS.map((p, i) => <button key={p.name} aria-pressed={i === plan} onClick={() => setPlan(i)}>{p.name}</button>)}</div></div>
      <div><label htmlFor="wait">Wait after each wave: <span className="num">{wait} min</span></label><input id="wait" type="range" min="0" max="60" step="5" value={wait} onChange={e => setWait(+e.target.value)} /></div>
      <div className="opts"><button aria-pressed={arm} onClick={() => setArm(!arm)}>Put an ARM location in wave one</button></div>
      <div className="row"><button className="go pop" onClick={ship}>Ship it</button><button onClick={many}>Average 200 releases</button></div>
    </div>
    <div className="stack g20">
      <div className="sites" role="img" aria-label={`Twenty locations: ${on.length} on version 2, ${hurt.length} broken`}>{Array.from({ length: 20 }, (_, i) => <i key={i} className={`${ARM.includes(i) ? 'arm ' : ''}${hurt.includes(i) ? 'hurt' : on.includes(i) ? 'new' : ''}`}>{hurt.includes(i) ? '!' : on.includes(i) ? 2 : 1}</i>)}</div>
      <p role="status" style={{ minHeight: '3.4em' }}>{msg}</p>
      {pts.length > 0 && <div className="stack"><h3>Your plans, averaged over 200 releases</h3><Scatter pts={pts} /><ol className="small quiet" style={{ paddingLeft: 22 }}>{pts.map((p, i) => <li key={i}>{PLANS[p.plan].name}, {p.wait} min wait{p.arm ? ', ARM in wave one' : ''}: {p.damage.toFixed(0)} damage, {p.hours.toFixed(1)} hours</li>)}</ol></div>}
    </div>
  </div>
}
function Scatter({ pts }: { pts: Pt[] }) {
  const [ref, w] = useWidth<SVGSVGElement>(), h = 270, l = 40, b = 44, mx = Math.max(3, ...pts.map(p => p.hours)) * 1.12, my = Math.max(60, ...pts.map(p => p.damage)) * 1.12
  const X = (v: number) => l + 16 + (v / mx) * (w - l - 30), Y = (v: number) => h - b - 14 - (v / my) * (h - b - 46)
  return <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${h}`} style={{ height: h }} role="img" aria-label="Hours to ship against damage per release. The same numbers are listed below.">
    <path d={`M${l} 26V${h - b}H${w}`} fill="none" stroke="var(--edge)" /><text x="0" y="14">Damage per release, in location-minutes</text><text x={w} y={h - 4} textAnchor="end">Hours for a clean release to reach everyone</text>
    {[0, 0.5, 1].map(f => <g key={f}><text x={l - 10} y={Y((my * f) / 1.12) + 5} textAnchor="end">{Math.round((my * f) / 1.12)}</text><text x={X((mx * f) / 1.12)} y={h - b + 18} textAnchor="middle">{((mx * f) / 1.12).toFixed(1)}</text></g>)}
    {pts.map((p, i) => { const last = i === pts.length - 1; return <g key={i}><circle cx={X(p.hours)} cy={Y(p.damage)} r="12" fill={last ? 'var(--pop)' : 'var(--bg)'} stroke={last ? 'var(--pop)' : 'var(--ink)'} strokeWidth="1.5" /><text x={X(p.hours)} y={Y(p.damage) + 5} textAnchor="middle" style={{ fill: last ? 'var(--bg)' : 'var(--ink)', fontWeight: 700 }}>{i + 1}</text></g> })}
  </svg>
}
