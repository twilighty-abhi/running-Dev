import { useState } from 'react'
import { fmt } from '../drills/index.ts'
import { Choice, Gauges } from '../ui.tsx'
import { outcome, PLANS, price, THREATS, type Plan, type Threat } from './recover.ts'

const t = (m: number) => (m === Infinity ? 'never' : m === 0 ? 'nothing' : m < 90 ? `${m} min` : m < 2880 ? `${fmt(m / 60)} h` : `${fmt(m / 1440)} days`)
export default function RecoverLab() {
  const [p, setP] = useState<Plan>('active'), [sep, setSep] = useState(false), [pitr, setPitr] = useState(false), rows = (Object.keys(THREATS) as Threat[]).map(k => ({ k, r: outcome(p, k, sep, pitr) })), dead = rows.filter(x => x.r[0] === Infinity).length
  return <div className="lab">
    <div className="stack g28">
      <Choice label="Strategy" value={p} options={(Object.keys(PLANS) as Plan[]).map(k => [k, PLANS[k].name])} onPick={setP} />
      <div className="opts"><button aria-pressed={sep || p === 'restore'} disabled={p === 'restore'} onClick={() => setSep(!sep)}>Copy backups to another provider's account</button><button aria-pressed={pitr} onClick={() => setPitr(!pitr)}>Keep a log, to restore to any minute</button></div>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={dead ? 'bad' : ''}>{dead ? `${dead === 1 ? 'One disaster ends' : 'Two disasters end'} the company` : p === 'active' ? 'Covered, and expensive' : 'You come back from all of them'}</h2></div>
      <Gauges items={[{ v: `${price(p, sep, pitr)}%`, label: 'Added to the hosting bill' }, { v: t(Math.max(...rows.filter(x => x.k !== 'thief' && x.k !== 'provider').map(x => x.r[0]))), label: 'Longest wait after an ordinary failure' }]} />
      <p><b>To keep it real:</b> {PLANS[p].work[0].toLowerCase() + PLANS[p].work.slice(1)}.</p>
      <div className="scroll"><table><thead><tr><th scope="col">Disaster</th><th scope="col">Back after</th><th scope="col">Data lost</th></tr></thead><tbody>{rows.map(({ k, r }) => <tr key={k}><th scope="row">{THREATS[k]}</th><td data-l="Back after" className={r[0] === Infinity ? 'bad' : ''}>{t(r[0])}</td><td data-l="Data lost" className={r[1] === Infinity ? 'bad' : ''}>{r[1] === Infinity ? 'all of it' : t(r[1])}</td></tr>)}</tbody></table></div>
      <p>{p === 'active' && dead ? 'The most expensive plan here survives a lost region in minutes, and does nothing about a stolen key. Two live copies are two copies of the same mistake.' : dead ? 'Every copy sits behind the same login. Move one out of reach.' : p === 'restore' && pitr ? 'For most companies this is the sensible place to be: hours to come back from the rare things, minutes of lost data, and a price nobody argues about.' : 'Now ask what an hour down costs you, and whether the next step up is cheaper than that.'}</p>
    </div>
  </div>
}
