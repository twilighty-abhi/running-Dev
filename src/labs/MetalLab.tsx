import { useState } from 'react'
import { Slider } from '../ui.tsx'
import { compare, P, type Load } from './metal.ts'

const usd = (n: number) => '$' + Math.round(n).toLocaleString('en'), STEP = { cores: [8, 16, 32, 64, 128, 256, 512, 1024], tb: [1, 5, 20, 50, 100, 300, 1000], egress: [0.5, 2, 10, 50, 200, 500] }
const COL = { machines: ['Machines', 'var(--c1)'], storage: ['Storage', 'var(--c2)'], traffic: ['Traffic out', 'var(--c3)'], people: ['Your people', 'var(--c4)'] } as const
export default function MetalLab() {
  const [i, setI] = useState({ cores: 3, tb: 2, egress: 2 }), [busy, setBusy] = useState(50), [hours, setHours] = useState(30), [rate, setRate] = useState(60)
  const l: Load = { cores: STEP.cores[i.cores], tb: STEP.tb[i.tb], egress: STEP.egress[i.egress], busy, hours, rate }, r = compare(l), all = [['The cloud', r.cloud], ['Rented servers', r.rent], ['Your own, in a data centre', r.own]] as const, max = Math.max(...all.map(a => a[1].total)), win = [...all].sort((a, b) => a[1].total - b[1].total)
  const gap = 1 - win[0][1].total / win[1][1].total
  return <div className="lab">
    <div className="stack g20">
      <Slider id="co" label="Cores in use, on average" value={i.cores} min={0} max={7} show={String(l.cores)} onChange={v => setI({ ...i, cores: v })} />
      <Slider id="tb" label="Data stored" value={i.tb} min={0} max={6} show={`${l.tb} TB`} onChange={v => setI({ ...i, tb: v })} />
      <Slider id="eg" label="Traffic out, a month" value={i.egress} min={0} max={5} show={`${l.egress} TB`} onChange={v => setI({ ...i, egress: v })} />
      <Slider id="by" label="Average load, as a share of the peak" value={busy} min={5} max={90} step={5} show={`${busy}%`} onChange={setBusy} />
      <Slider id="hr" label="Extra hours a month to run your own" value={hours} min={0} max={320} step={10} show={String(hours)} onChange={setHours} />
      <Slider id="ra" label="Cost of one of those hours" value={rate} min={10} max={150} step={10} show={usd(rate)} onChange={setRate} />
    </div>
    <div className="stack g28">
      <div role="status"><h2>{gap < 0.15 ? 'Too close to call on money' : `${win[0][0]} ${win[0][0].endsWith('s') ? 'are' : 'is'} cheapest here`}</h2></div>
      {all.map(([n, x]) => <div key={n} className="stack g8"><div className="row apart"><b>{n}</b><span className="num">{usd(x.total)} a year</span></div><div style={{ display: 'flex', height: 30, width: `${(x.total / max) * 100}%`, minWidth: 6 }} role="img" aria-label={Object.entries(COL).map(([k, c]) => `${c[0]} ${usd(x[k as keyof typeof COL])}`).join(', ')}>{Object.entries(COL).map(([k, c]) => <div key={k} title={c[0]} style={{ width: `${(x[k as keyof typeof COL] / x.total) * 100}%`, background: c[1], borderRight: '1px solid var(--bg)' }} />)}</div></div>)}
      <div className="row small quiet" style={{ gap: '4px 20px' }}>{Object.values(COL).map(c => <span key={c[0]}><i style={{ display: 'inline-block', width: 12, height: 12, background: c[1], marginRight: 6 }} />{c[0]}</span>)}</div>
      <p>{busy < 25 ? 'Your load is spiky. The cloud can shrink between spikes, and machines you own cannot.' : hours * rate * 12 > r.cloud.total * 0.5 ? 'The people cost more than the machines save. At this size, that is the usual answer.' : gap < 0.15 ? 'When the money is even, choose the one your team can run at 3 a.m.' : win[0][0] === 'The cloud' ? 'Small and steady is still cheap to rent by the hour.' : 'Steady load, a lot of data or traffic, and people who can run it. This is the case where leaving the cloud pays.'}</p>
      <p className="small quiet">What the bars leave out: moving, hardware that fails, lead times, being wrong about growth, and services such as managed databases that you would now run yourself. Prices used: a cloud core {usd(P.cloudCore)}, rented {usd(P.rentCore)}, owned {usd(P.ownCore)} a year, with power and space, over five years; rack and network {usd(P.ownRack)} a year; each terabyte out {usd(P.cloudEgress)}, {usd(P.rentEgress)} or {usd(P.ownEgress)}.</p>
    </div>
  </div>
}
