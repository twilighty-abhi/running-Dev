import { useState } from 'react'
import { Choice, Gauges } from '../ui.tsx'
import { CUSTOMERS, hand, hurt, WORKERS, type Shape } from './cells.ts'

export default function CellsLab() {
  const [shape, setShape] = useState<Shape>('shared'), [size, setSize] = useState(2), [who, setWho] = useState(7), h = hurt(shape, size), cell = Math.floor((who % CUSTOMERS) / (CUSTOMERS / (WORKERS / size)))
  const workers = (c: number) => (shape === 'shared' ? Array.from({ length: WORKERS }, (_, i) => i) : shape === 'cells' ? Array.from({ length: size }, (_, i) => (c === who ? cell : c % (WORKERS / size)) * size + i) : hand(c, size)), bad = workers(who)
  return <div className="lab">
    <div className="stack g28">
      <Choice label="How customers share 12 workers" value={shape} options={[['shared', 'Everyone uses all of them'], ['cells', 'Cells: each group has its own'], ['shuffle', 'Shuffle sharding: each customer is dealt a hand']]} onPick={setShape} />
      {shape !== 'shared' && <Choice label={shape === 'cells' ? 'Workers in each cell' : 'Workers in each hand'} value={size} options={[[2, '2'], [3, '3'], [4, '4']]} onPick={setSize} />}
      <div><button className="go pop" onClick={() => setWho((who * 7 + 13) % 997)}>Another customer goes bad</button></div>
    </div>
    <div className="stack g28">
      <div role="status"><h2>{h.down === CUSTOMERS ? 'Everybody is down' : h.down <= 5 ? `${h.down} of ${CUSTOMERS.toLocaleString('en')} customers ${h.down === 1 ? 'is' : 'are'} down` : `${h.down} customers are down, the rest never notice`}</h2></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 8 }} role="img" aria-label={`Workers ${bad.map(b => b + 1).join(', ')} have crashed`}>{Array.from({ length: WORKERS }, (_, i) => <div key={i} style={{ padding: '18px 0', textAlign: 'center', border: '1px solid', borderColor: bad.includes(i) ? 'var(--red)' : 'var(--edge)', background: bad.includes(i) ? 'var(--red)' : 'none', color: bad.includes(i) ? 'var(--bg)' : 'inherit', borderRadius: 10 }} className="num">{bad.includes(i) ? 'down' : i + 1}</div>)}</div>
      <Gauges items={[{ v: h.down.toLocaleString('en'), label: 'Lose every worker they had', tone: h.down > 100 ? 'bad' : '' }, { v: h.degraded.toLocaleString('en'), label: 'Lose some, and retry onto another' }, { v: h.groups.toLocaleString('en'), label: shape === 'shuffle' ? 'Different hands possible' : 'Separate groups' }]} />
      <p>Customer {who} sent a request that crashes every worker that touches it, and keeps retrying. {shape === 'shared' ? 'It reached all twelve.' : shape === 'cells' ? 'It could only reach its own cell.' : 'It took down its own hand. Almost nobody else was dealt exactly the same one.'}</p>
      {shape === 'shuffle' && <p className="quiet">This only works if clients retry on another worker, and if the workers share nothing that the poison can also reach, such as a database.</p>}
    </div>
  </div>
}
