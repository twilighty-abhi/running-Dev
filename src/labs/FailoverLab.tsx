import { useState } from 'react'
import { fmt } from '../drills/index.ts'
import { Choice, Gauges } from '../ui.tsx'
import { judge, type Event, type Setup } from './failover.ts'

const EV: [Event, string][] = [['dies', 'The primary dies'], ['blip', 'The network drops for 20 seconds'], ['split', 'The copies lose sight of a healthy primary'], ['copy', 'A copy dies']]
const time = (s: number) => (s < 60 ? `${s} s` : `${fmt(s / 60)} min`)
export default function FailoverLab() {
  const [s, setS] = useState<Setup>({ mode: 'async', far: 'zone', wait: 10, fence: false }), up = (p: Partial<Setup>) => setS({ ...s, ...p }), all = EV.map(([e, n]) => ({ e, n, r: judge(s, e) }))
  const worst = Math.max(...all.map(a => a.r.lost)), down = Math.max(...all.map(a => a.r.down)), split = all.some(a => a.r.conflict)
  return <div className="lab">
    <div className="stack g28">
      <Choice label="When is an order confirmed?" value={s.mode} options={[['async', 'As soon as the primary has it'], ['sync', 'When the one copy has it too'], ['quorum', 'When either of two copies has it too']]} onPick={mode => up({ mode })} />
      <Choice label="Where is the copy?" value={s.far} options={[['zone', 'Another zone, 1.5 ms away'], ['region', 'Another region, 70 ms away']]} onPick={far => up({ far })} />
      <Choice label="Fail over after silence of" value={s.wait} options={[[10, '10 seconds'], [30, '30 seconds'], [120, '2 minutes']]} onPick={wait => up({ wait })} />
      <div className="opts"><button aria-pressed={s.fence} onClick={() => up({ fence: !s.fence })}>Cut off the old primary before promoting a copy</button></div>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={split ? 'bad' : ''}>{split ? 'You can end up with two truths' : worst ? 'You can lose confirmed orders' : down >= 600 ? 'Safe, and easy to stop' : 'Nothing confirmed is ever lost'}</h2></div>
      <Gauges items={[{ v: `${fmt(all[0].r.commit)} ms`, label: 'Added to every order, always' }, { v: worst, label: 'Confirmed orders lost, at worst', tone: worst ? 'bad' : '' }, { v: time(down), label: 'Longest outage below', tone: down >= 600 ? 'bad' : '' }]} />
      <dl className="rows">{all.map(({ e, n, r }) => <div key={e}><dt>{n}</dt><dd><b>{r.down ? `${time(r.down)} without orders` : 'Orders continue'}{r.lost ? `, ${r.lost} lost` : ''}{r.conflict ? `, about ${r.conflict.toLocaleString('en')} in conflict` : ''}.</b> {r.notes.join(' ')}</dd></div>)}</dl>
    </div>
  </div>
}
