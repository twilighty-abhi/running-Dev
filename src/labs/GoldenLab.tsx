import { useState } from 'react'
import { useWidth } from '../hooks.ts'
import { Choice, Gauges, Legend } from '../ui.tsx'
import { simulate, type Path } from './golden.ts'

export default function GoldenLab() {
  const [p, setP] = useState<Path>({ force: true, hatch: false, update: 'copy', scope: 'whole', day2: false }), up = (x: Partial<Path>) => setP({ ...p, ...x }), r = simulate(p), [ref, w] = useWidth<SVGSVGElement>()
  const H = 230, X = (m: number) => 40 + ((m - 1) / 23) * (w - 52), Y = (v: number) => H - 28 - Math.min(1, v) * (H - 44), line = (f: (x: (typeof r.rows)[number]) => number) => r.rows.map((x, i) => `${i ? 'L' : 'M'}${X(x.month)} ${Y(f(x))}`).join('')
  return <div className="lab">
    <div className="stack g28">
      <Choice label="How do teams end up on it?" value={p.force ? 'y' : 'n'} options={[['y', 'Everyone must, by the end of the quarter'], ['n', 'It is there, and it is easier than the alternative']]} onPick={v => up({ force: v === 'y' })} />
      <Choice label="What is in the first version?" value={p.scope} options={[['whole', 'Every kind of service, every language'], ['small', 'The most common service, done well']]} onPick={scope => up({ scope })} />
      <Choice label="How do later fixes reach existing services?" value={p.update} options={[['copy', 'They do not: the template is copied once'], ['prs', 'A bot opens a pull request in each repository'], ['shared', 'A shared workflow or library that all of them use']]} onPick={update => up({ update })} />
      <div className="opts"><button aria-pressed={p.day2} onClick={() => up({ day2: !p.day2 })}>Include dashboards, alerts and upgrades</button><button aria-pressed={p.hatch} onClick={() => up({ hatch: !p.hatch })}>Let teams leave it for a part they need to change</button></div>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={r.swamped ? 'bad' : ''}>{r.swamped ? `The platform team drowns in month ${r.swamped}` : r.on < 15 ? 'Quiet, because few use it' : r.drift > 0.5 ? 'Popular, and quietly falling apart' : 'It pays for itself'}</h2></div>
      <Gauges items={[{ v: `${r.on} of 40`, label: 'Teams on it after two years' }, { v: `${Math.round(r.drift * 100)}%`, label: 'Services that no longer match it', tone: r.drift > 0.5 ? 'bad' : '' }, { v: `${Math.round(r.load)} days`, label: `Support a month, of ${r.room} you have`, tone: r.load > r.room ? 'bad' : '' }]} />
      <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${H}`} style={{ height: H }} role="img" aria-label="Adoption, drift and support load over 24 months. End values are above.">
        <path d={`M40 12V${H - 28}H${w}`} fill="none" stroke="var(--edge)" />{[1, 6, 12, 18, 24].map(m => <text key={m} x={X(m)} y={H - 8} textAnchor={m === 24 ? 'end' : 'middle'}>{m === 1 ? '' : `month ${m}`}</text>)}{[0, 0.5, 1].map(v => <text key={v} x="32" y={Y(v) + 5} textAnchor="end">{v * 100}%</text>)}
        <path d={line(x => x.on / 40)} fill="none" stroke="var(--ink)" strokeWidth="3" /><path d={line(x => x.drift)} fill="none" stroke="var(--pop)" strokeWidth="2.5" strokeDasharray="6 4" /><path d={line(x => x.load / r.room)} fill="none" stroke="var(--red)" strokeWidth="2.5" /></svg>
      <Legend items={[['var(--ink)', 'Teams using it'], ['repeating-linear-gradient(90deg, var(--pop) 0 6px, transparent 6px 9px)', 'Drift'], ['var(--red)', 'Support, as a share of the time you have']]} />
      <p>{p.force && !p.hatch ? 'A mandate fills the chart fast. It also turns every missing feature into your emergency, because nobody has another way.' : p.update === 'copy' ? 'A copied template is out of date the day after. Each security fix becomes forty separate conversations.' : !p.day2 ? 'Creating a service takes an afternoon. Running it takes years, and that is the part people came for help with.' : p.update === 'shared' ? 'Shared pieces barely drift, and one bad change reaches everyone at once. Release them the way you release a product: in stages.' : 'Slow at first, then teams tell each other. Watch the support line, not only adoption.'}</p>
    </div>
  </div>
}
