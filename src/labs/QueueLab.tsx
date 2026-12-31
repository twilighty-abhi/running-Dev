import { useMemo, useState } from 'react'
import { useWidth } from '../hooks.ts'
import { Choice, Gauges, Legend, Slider } from '../ui.tsx'
import { simulate, type Q } from './queue.ts'

const STEPS = [10, 20, 30, 40, 50, 60, 70, 75, 80, 85, 90, 93, 95, 97, 99, 105, 115, 130]
const ms = (v: number) => (v < 1000 ? `${v} ms` : `${(v / 1000).toFixed(1)} s`)
export default function QueueLab() {
  const [i, setI] = useState(6), [workers, setW] = useState(4), [limit, setL] = useState(1000), [spread, setS] = useState<Q['spread']>('mixed')
  const curve = useMemo(() => STEPS.map(busy => ({ busy, ...simulate({ busy, workers, limit, spread }) })), [workers, limit, spread]), now = curve[i], [ref, w] = useWidth<SVGSVGElement>()
  const H = 260, l = 52, b = 40, top = 4000, X = (v: number) => l + ((v - 10) / 120) * (w - l - 12), Y = (v: number) => H - b - (Math.log10(Math.min(v, top) / 50) / Math.log10(top / 50)) * (H - b - 14)
  const line = (k: 'p50' | 'p99') => curve.map((c, j) => `${j ? 'L' : 'M'}${X(c.busy)} ${Y(Math.max(50, c[k]))}`).join('')
  return <div className="lab">
    <div className="stack g28">
      <Slider id="bz" label="Work arriving, as a share of what you can do" value={i} min={0} max={STEPS.length - 1} show={`${now.busy}%`} onChange={setI} />
      <Choice label="Workers" value={workers} options={[[1, 'One'], [4, 'Four'], [16, 'Sixteen']]} onPick={setW} />
      <Choice label="The work" value={spread} options={[['steady', 'Every request takes 100 ms'], ['mixed', 'One in twenty takes 700 ms, the rest 68 ms']]} onPick={setS} />
      <Choice label="Waiting line" value={limit} options={[[1000, 'As long as it gets'], [20, 'At most 20, then say no'], [4, 'At most 4, then say no']]} onPick={setL} />
    </div>
    <div className="stack g28">
      <Gauges items={[{ v: ms(now.p50), label: 'Half are faster than' }, { v: ms(now.p99), label: '1 in 100 is slower than', tone: now.p99 > 1000 ? 'bad' : '' }, { v: `${now.turned < 0.001 ? 0 : (now.turned * 100).toFixed(now.turned < 0.01 ? 1 : 0)}%`, label: 'Turned away', tone: now.turned > 0.01 ? 'bad' : '' }]} />
      <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${H}`} style={{ height: H }} role="img" aria-label="Response time against load. Values for the chosen load are above.">
        {[50, 100, 200, 500, 1000, 4000].map(v => <g key={v}><path d={`M${l} ${Y(v)}H${w}`} stroke="var(--line)" /><text x={l - 8} y={Y(v) + 5} textAnchor="end">{v < 1000 ? v : v / 1000 + ' s'}</text></g>)}
        {[20, 40, 60, 80, 100, 120].map(v => <text key={v} x={X(v)} y={H - b + 20} textAnchor="middle">{v}%</text>)}<text x={w} y={H - 2} textAnchor="end">Load</text>
        <path d={line('p99')} fill="none" stroke="var(--red)" strokeWidth="2.5" /><path d={line('p50')} fill="none" stroke="var(--ink)" strokeWidth="3" />
        <circle cx={X(now.busy)} cy={Y(Math.max(50, now.p99))} r="6" fill="var(--red)" /><circle cx={X(now.busy)} cy={Y(Math.max(50, now.p50))} r="6" fill="var(--ink)" />
      </svg>
      <p role="status">{now.busy > 100 ? (limit > 100 ? 'More arrives than you can finish. The line only grows, and everyone in it waits longer than the last.' : `More arrives than you can finish, so ${Math.round(now.turned * 100)}% are told no at once. The rest still get a quick answer.`) : now.busy >= 90 ? 'Little changed in the load, and a lot changed in the waiting. This is the steep part.' : now.busy >= 70 ? 'Still comfortable for most, but the slowest requests are already telling you something.' : 'Plenty of room. A lost worker or a small spike would not be noticed.'}</p>
      <Legend items={[['var(--ink)', 'The typical request'], ['var(--red)', 'The slowest 1 in 100']]} />
      <p className="small quiet">The time scale is compressed: each line up is about twice the one below.</p>
    </div>
  </div>
}
