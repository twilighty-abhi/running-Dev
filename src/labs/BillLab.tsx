import { useMemo, useState } from 'react'
import { finish } from '../store.ts'
import { Gauges } from '../ui.tsx'
import { bestPlan, LINES, score, TOTAL, WEEK } from './bill.ts'

const usd = (n: number) => '$' + n.toLocaleString('en')
export default function BillLab() {
  const [p, setP] = useState<string[]>([]), [end, setEnd] = useState(false), s = score(p), best = useMemo(bestPlan, [])
  const stop = () => { setEnd(true); finish('labs/find-the-leak', `lab: found ${usd(s.saves)} a month on the invoice`) }
  return <div className="lab" style={{ gridTemplateColumns: 'minmax(0,7fr) minmax(0,4fr)' }}>
    <ul className="list">{LINES.map(l => { const on = p.includes(l.id), can = !end && !on && l.hours <= s.left; return <li key={l.id} style={{ padding: '14px 0' }}><div className="row apart"><span><b>{l.name}</b><br /><span className="quiet small">Looking into it takes {l.hours} hours</span></span><span className="row"><span className="num">{usd(l.cost)}</span>{!on && !end && <button disabled={!can} onClick={() => setP([...p, l.id])}>Look into it</button>}</span></div>
      {(on || end) && <p style={{ marginTop: 8 }} className={on ? '' : 'quiet'}><b className={l.saves > 1000 ? 'popc' : ''}>{l.saves ? `Saves ${usd(l.saves)}.` : 'Leave it alone.'}</b> {l.found} {l.risk ?? ''}</p>}</li> })}</ul>
    <div className="stack g28">
      <Gauges items={[{ v: usd(TOTAL), label: 'This month\'s bill' }, { v: usd(s.saves), label: 'Found so far, a month' }, { v: `${s.left} h`, label: `Left of ${WEEK} hours` }]} />
      {end ? <><h2>{s.saves >= best.saves ? 'Nobody could have found more' : `You found ${Math.round((s.saves / best.saves) * 100)}% of what was there`}</h2><p>With {WEEK} hours, the best plan saves {usd(best.saves)} a month: {LINES.filter(l => best.ids.includes(l.id)).map(l => l.name.toLowerCase()).join(', ')}.</p><p>Notice what those have in common. They are things nobody was using, or traffic taking an expensive route. The two biggest lines of real work were already about right.</p><div><button onClick={() => { setP([]); setEnd(false) }}>Start over</button></div></>
        : <><p className="quiet">Your time is the budget. Rank by what you expect to save for each hour, not by the size of the line.</p><div><button className="go pop" disabled={!p.length} onClick={stop}>I have seen enough</button></div></>}
    </div>
  </div>
}
