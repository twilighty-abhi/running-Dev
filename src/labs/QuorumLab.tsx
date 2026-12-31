import { useState } from 'react'
import { Choice, Gauges } from '../ui.tsx'
import { fatalZones, layout, majority, state } from './quorum.ts'

export default function QuorumLab() {
  const [n, setN] = useState(3), [zones, setZones] = useState(3), [m, setM] = useState(layout(3, 3)), s = state(m), z = Math.min(zones, n), fatal = fatalZones(n, z)
  const build = (a: number, b: number) => { setN(a); setZones(b); setM(layout(a, Math.min(b, a))) }
  const flip = (f: (x: (typeof m)[number]) => boolean, up: boolean) => setM(m.map(x => (f(x) ? { ...x, up } : x)))
  return <div className="lab">
    <div className="stack g28">
      <Choice label="Control plane machines" value={n} options={[1, 2, 3, 4, 5, 7].map(v => [v, String(v)])} onPick={v => build(v, zones)} />
      <Choice label="Zones to spread them over" value={zones} options={[[1, 'One'], [2, 'Two'], [3, 'Three']]} onPick={v => build(n, v)} />
      <div><button onClick={() => build(n, zones)}>Bring everything back</button></div>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={s.writes ? (s.spare ? 'good' : '') : 'bad'}>{!s.writes ? 'No quorum: nothing can change' : s.spare ? 'Healthy, with room to lose more' : 'Working, but the next loss stops it'}</h2></div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${z}, minmax(0,1fr))`, gap: 16 }}>{Array.from({ length: z }, (_, i) => { const here = m.filter(x => x.zone === i), dead = here.every(x => !x.up); return <div key={i} className="stack" style={{ border: '1px solid var(--line)', padding: 14 }}>
        <span className="quiet">Zone {'ABC'[i]}</span>{here.map(x => <button key={x.id} onClick={() => flip(y => y.id === x.id, !x.up)} style={x.up ? { background: 'var(--c1)', color: 'var(--bg)', borderColor: 'var(--c1)' } : { borderStyle: 'dashed', color: 'var(--red)' }}>{x.id + 1}: {x.up ? 'up' : 'down'}</button>)}
        <button onClick={() => flip(y => y.zone === i, dead)} style={{ border: 0, padding: 0, color: 'var(--ink2)', textDecoration: 'underline' }}>{dead ? 'Restore zone' : 'Cut the power'}</button></div> })}</div>
      <Gauges items={[{ v: `${s.up} of ${n}`, label: 'Alive' }, { v: s.need, label: 'Needed to agree' }, { v: s.tolerates, label: 'Losses this size survives' }]} />
      <div className="two" style={{ gap: 28 }}><div className="stack g8"><h3>Still works</h3><ul className="stack g8" style={{ paddingLeft: 20 }}><li>Containers that are already running</li><li>Traffic between them, for as long as nothing moves</li>{s.writes && <><li>Deploys, scaling and self-healing</li><li>Every kubectl command</li></>}</ul></div>
        <div className="stack g8"><h3>{s.writes ? 'Worth knowing' : 'Stopped'}</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{s.writes ? <>{n % 2 === 0 && <li>{n} machines survive no more losses than {n - 1} do, and there is one more to fail.</li>}{fatal.length > 0 && n > 1 && <li>Losing zone {fatal.map(f => 'ABC'[f]).join(' or ')} on its own would stop this cluster.</li>}{n === 1 && <li>One machine is a fair choice when a restore is acceptable. It has no failover.</li>}{n >= 5 && <li>Every write waits for {majority(n)} machines, so more members make writes slower.</li>}{fatal.length === 0 && n % 2 === 1 && n > 1 && <li>Any one zone can go away.</li>}</> : <><li>Replacing failed pods</li><li>Deploys, scaling, new certificates</li><li>Recovery after any further failure</li></>}</ul></div></div>
    </div>
  </div>
}
