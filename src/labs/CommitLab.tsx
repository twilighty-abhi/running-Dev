import { useState } from 'react'
import { useWidth } from '../hooks.ts'
import { Choice, Gauges, Legend, Slider } from '../ui.tsx'
import { FUTURES, plan, type Future, type Term } from './commit.ts'

const pc = (v: number) => `${Math.round(v * 100)}%`
export default function CommitLab() {
  const [lv, setLv] = useState(80), [term, setTerm] = useState<Term>(3), [ladder, setLadder] = useState(false), [seen, setSeen] = useState<Future>('flat'), [ref, w] = useWidth<SVGSVGElement>()
  const r = plan(lv / 100, term, seen, ladder), all = (Object.keys(FUTURES) as Future[]).map(f => ({ f, r: plan(lv / 100, term, f, ladder) })), worst = Math.min(...all.map(a => a.r.saved))
  const H = 230, mx = Math.max(130, ...r.rows.map(x => x.use)) * 1.05, X = (i: number) => 34 + (i / 35) * (w - 44), Y = (v: number) => H - 26 - (v / mx) * (H - 40)
  return <div className="lab">
    <div className="stack g28">
      <Slider id="lv" label="Promise to pay for this share of today's usage" value={lv} min={0} max={100} step={5} show={`${lv}%`} onChange={setLv} />
      <Choice label="For how long" value={term} options={[[1, 'One year at a time, 28% off'], [3, 'Three years, 46% off']]} onPick={setTerm} />
      <div className="opts"><button aria-pressed={ladder} onClick={() => setLadder(!ladder)}>Buy it in four parts, three months apart</button></div>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={worst < 0 ? 'bad' : ''}>{worst < 0 ? 'In one of these futures you lose money' : worst > 0.15 ? 'Good in every future below' : 'Safe, with money left on the table'}</h2></div>
      <dl className="rows">{all.map(({ f, r: x }) => <div key={f} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><dt><button onClick={() => setSeen(f)} aria-pressed={seen === f} style={{ border: 0, padding: 0, minHeight: 40, background: 'none', textAlign: 'left', color: seen === f ? 'var(--pop)' : 'inherit' }}>{FUTURES[f].name}</button></dt><dd className={x.saved < 0 ? 'bad' : ''} style={{ alignSelf: 'center' }}>{x.saved < 0 ? `costs ${pc(-x.saved)} more` : `saves ${pc(x.saved)}`}</dd></div>)}</dl>
      <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${H}`} style={{ height: H }} role="img" aria-label={`Usage and commitment over 36 months: ${FUTURES[seen].name}`}>
        <path d={`M34 10V${H - 26}H${w}`} fill="none" stroke="var(--edge)" />{[0, 12, 24, 35].map(m => <text key={m} x={X(m)} y={H - 6} textAnchor={m === 35 ? 'end' : 'middle'}>{m ? `month ${m + (m === 35 ? 1 : 0)}` : ''}</text>)}
        <path d={`M${X(0)} ${H - 26}${r.rows.map((x, i) => `L${X(i)} ${Y(x.cover)}`).join('')}L${X(35)} ${H - 26}Z`} fill="var(--pop)" opacity=".3" />
        <path d={r.rows.map((x, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(x.use)}`).join('')} fill="none" stroke="var(--ink)" strokeWidth="3" /></svg>
      <Gauges items={[{ v: pc(r.covered), label: 'Of usage gets the discount' }, { v: pc(r.used), label: 'Of the promise is used', tone: r.used < 0.9 ? 'bad' : '' }, { v: `$${Math.round(r.wasted)}k`, label: 'Paid for and not used, in 3 years', tone: r.wasted > 100 ? 'bad' : '' }]} />
      <Legend items={[['var(--ink)', 'What you use, $100k a month today'], ['color-mix(in srgb, var(--pop) 30%, transparent)', 'What you promised']]} />
      <p className="small quiet">Choose a future above to see it here.</p>
    </div>
  </div>
}
