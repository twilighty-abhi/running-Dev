import { useState } from 'react'
import { fmt } from '../drills/index.ts'
import { finish } from '../store.ts'
import { Gauges, Seg } from '../ui.tsx'
import { APP, DB, EXTRA, judge, USERS, type Design } from './size.ts'

export default function SizeLab() {
  const [u, setU] = useState<number>(10000), [d, setD] = useState<Design>({ app: 'k8s', db: 'managed', extras: ['kafka', 'cache'] }), [fit, setFit] = useState<number[]>([])
  const j = judge(u, d)
  const change = (users: number, x: Design) => {
    setU(users); setD(x)
    if (judge(users, x).fits && !fit.includes(users)) { const f = [...fit, users]; setFit(f); if (f.length === USERS.length) finish('labs/size-this-system', 'lab: found a fitting design at all five sizes') }
  }
  const flip = (x: string) => change(u, { ...d, extras: d.extras.includes(x) ? d.extras.filter(e => e !== x) : [...d.extras, x] })
  const pct = (v: number) => (v > 9.99 ? '>999%' : v < 0.01 ? '<1%' : Math.round(v * 100) + '%')
  return <div className="stack gl">
    <div><span className="quiet">People using it each day</span><Seg label="People using it each day" value={u} options={USERS.map(n => [n, n.toLocaleString('en')])} onPick={n => change(n, d)} /></div>
    <div className="lab">
      <div className="stack g28">
        <div className="stack g8"><p className="h3" id="ap">What runs the app</p><div className="opts" role="group" aria-labelledby="ap">{Object.entries(APP).map(([k, v]) => <button key={k} aria-pressed={d.app === k} onClick={() => change(u, { ...d, app: k as Design['app'] })}>{v.name}</button>)}</div></div>
        <div className="stack g8"><p className="h3" id="dt">Where the data lives</p><div className="opts" role="group" aria-labelledby="dt">{Object.entries(DB).map(([k, v]) => <button key={k} aria-pressed={d.db === k} onClick={() => change(u, { ...d, db: k as Design['db'] })}>{v.name}</button>)}</div></div>
        <div className="stack g8"><p className="h3" id="ex">What else you add</p><div className="opts" role="group" aria-labelledby="ex">{Object.entries(EXTRA).map(([k, v]) => <button key={k} aria-pressed={d.extras.includes(k)} onClick={() => flip(k)}>{v.name}</button>)}</div></div>
      </div>
      <div className="stack g28">
        <div role="status"><h2 className={j.fits ? 'good' : j.over.length ? 'bad' : ''}>{j.verdict}</h2></div>
        <Gauges items={[{ v: fmt(j.rps), label: 'Requests a second at peak' }, { v: pct(j.appUse), label: 'App busy at peak', tone: j.appUse > 0.6 ? 'bad' : '' }, { v: pct(j.dbUse), label: 'Database busy at peak', tone: j.dbUse > 0.6 ? 'bad' : '' }, { v: '$' + j.cost.toLocaleString('en'), label: 'A month, roughly' }]} />
        <p><b>To run it:</b> {j.people.toLowerCase()}.</p>
        {([['Falls over', j.over], ['At risk', j.risk], ['Could be simpler or cheaper', j.waste]] as const).filter(([, l]) => l.length).map(([t, l]) => <div key={t} className="stack g8"><h3>{t}</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{l.map(x => <li key={x}>{x}</li>)}</ul></div>)}
        <p className="quiet">{fit.length === USERS.length ? 'You found a design that fits at every size.' : `Designs that fit found at ${fit.length} of ${USERS.length} sizes. Try the same design one size up, and see what breaks first.`}</p>
      </div>
    </div>
  </div>
}
