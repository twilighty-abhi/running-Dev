import { useState } from 'react'
import { fmt } from '../drills/index.ts'
import { Choice, Gauges, Slider } from '../ui.tsx'
import { run } from './burn.ts'

const E = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 25, 50, 100], T = [1, 3, 5, 10, 20, 45, 90, 240, 720, 2880]
const dur = (m: number) => (m < 90 ? `${m} min` : m < 2880 ? `${fmt(m / 60)} h` : `${fmt(m / 1440)} days`)
export default function BurnLab() {
  const [slo, setSlo] = useState(99.9), [e, setE] = useState(6), [t, setT] = useState(4), r = run(slo, { errors: E[e], minutes: T[t] }, { over: 5, percent: 1 })
  const fired = r.rules.filter(x => x.at !== undefined)
  return <div className="lab">
    <div className="stack g28">
      <Choice label="Your target over 30 days" value={slo} options={[[99, '99%'], [99.9, '99.9%'], [99.99, '99.99%']]} onPick={setSlo} />
      <Slider id="er" label="Requests that fail" value={e} min={0} max={E.length - 1} show={`${E[e]}%`} onChange={setE} />
      <Slider id="du" label="For how long" value={t} min={0} max={T.length - 1} show={dur(T[t])} onChange={setT} />
      <p className="quiet">Try 5% for 3 minutes, then 0.2% for two days. Which one deserves to wake someone?</p>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={r.page ? 'bad' : ''}>{r.page ? `Someone is paged after ${dur(r.page)}` : fired.length ? `A ticket is opened after ${dur(fired[0].at!)}` : 'Nobody is disturbed'}</h2></div>
      <Gauges items={[{ v: `${fmt(r.burn)}x`, label: 'Burn rate' }, { v: r.spent > 9.99 ? '>999%' : `${fmt(r.spent * 100)}%`, label: "Of the month's budget, in total", tone: r.spent > 1 ? 'bad' : '' }, { v: r.spentAtPage === undefined ? '-' : `${fmt(r.spentAtPage * 100)}%`, label: 'Already gone when the page arrives' }]} />
      <dl className="rows">{r.rules.map(x => <div key={x.name} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><dt style={{ fontWeight: 600 }}>{x.name}</dt><dd className={x.at ? 'popc' : 'quiet'}>{x.at ? `${x.act === 'page' ? 'Pages' : 'Ticket'} after ${dur(x.at)}` : 'Stays quiet'}</dd></div>)}
        <div style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><dt style={{ fontWeight: 600 }}>For comparison: errors above 1% for 5 min</dt><dd className={r.naive ? 'popc' : 'quiet'}>{r.naive ? `Pages after ${dur(r.naive)}` : 'Stays quiet'}</dd></div></dl>
      <p>{r.page && r.spent < 0.02 ? 'That is a page for less than 2% of the budget. Consider a longer short window for this service.' : !r.page && r.naive ? `The simple rule wakes someone here. The budget says it cost ${fmt(r.spent * 100)}%, so it can wait.` : r.page && !r.naive ? 'The simple rule sleeps through this one, and the budget is burning.' : !fired.length && r.spent > 0.1 ? 'Nothing fired, and a real part of the budget is gone. That is what the weekly look at the budget is for.' : 'The rules and the budget agree.'}</p>
    </div>
  </div>
}
