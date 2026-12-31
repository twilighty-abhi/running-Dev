import { useState } from 'react'
import { Link } from 'react-router-dom'
import { idx } from '../data.ts'
import { Gauges, Seg, Slider } from '../ui.tsx'
import { advise, GOALS, kwh, type Goal } from './tiers.ts'

const USD = [0, 50, 100, 150, 300, 450, 700, 900, 1500, 2000, 3000], INR = [0, 4000, 10000, 20000, 35000, 70000, 80000, 90000, 150000, 200000, 300000]
export default function TierLab() {
  const [inr, setInr] = useState(false), [b, setB] = useState(3), [goals, setGoals] = useState<Goal[]>(['k8s']), [rate, setRate] = useState(17), money = inr ? INR : USD
  const cur = (n: number) => (inr ? '₹' + n.toLocaleString('en-IN') : '$' + n.toLocaleString('en')), r = advise(money[b], inr, goals), t = r.best, month = kwh(t.watts) * (inr ? rate : rate / 100), id = `home-lab/${t.slug}`
  return <div className="lab">
    <div className="stack g28">
      <div><span className="quiet">Currency</span><Seg label="Currency" value={inr ? 'inr' : 'usd'} options={[['usd', 'US dollars'], ['inr', 'Indian rupees']]} onPick={v => { setInr(v === 'inr'); setRate(v === 'inr' ? 8 : 17) }} /></div>
      <Slider id="bg" label="You can spend, once" value={b} min={0} max={USD.length - 1} show={cur(money[b])} onChange={setB} />
      <div className="stack g8" role="group" aria-label="What you want to practise"><p className="h3">What you want to practise</p><div className="opts">{(Object.keys(GOALS) as Goal[]).map(g => <button key={g} aria-pressed={goals.includes(g)} onClick={() => setGoals(goals.includes(g) ? goals.filter(x => x !== g) : [...goals, g])}>{GOALS[g]}</button>)}</div></div>
      <Slider id="kw" label="Electricity, for each kWh" value={rate} min={inr ? 3 : 5} max={inr ? 15 : 60} show={inr ? `₹${rate}` : `${rate} cents`} onChange={setRate} />
    </div>
    <div className="stack g28">
      <div className="stack g8"><p className="quiet">Tier {t.id}</p><div role="status"><h2>{t.name}</h2></div><p>{t.buy}.</p></div>
      <Gauges items={[{ v: `about ${cur(inr ? t.inr : t.usd)}`, label: 'Once' }, { v: t.watts ? (inr ? '₹' + Math.round(month).toLocaleString('en-IN') : '$' + month.toFixed(month < 10 ? 1 : 0)) : 'none', label: 'Power, a month, always on' }, { v: t.noise, label: 'Noise' }]} />
      <div className="stack g8"><h3>You can practise</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{t.teaches.map(g => <li key={g}>{GOALS[g]}</li>)}</ul></div>
      <p><b>What it cannot show you:</b> {t.gap[0].toLowerCase() + t.gap.slice(1)}.</p>
      {r.extra.length > 0 && <div className="stack g8"><h3>For the rest of your list</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{r.extra.map(x => <li key={x}>{x}</li>)}</ul></div>}
      <p className="quiet">Buy the smallest lab that teaches the next thing you need. You can always add a machine.</p>
      {idx.lessons[id] && <div><Link className="btn go" to={`/learn/${id}`}>How to build it</Link></div>}
    </div>
  </div>
}
