import { useState } from 'react'
import { Gauges, Legend, Slider } from '../ui.tsx'
import { lose, NODE, pack } from './pack.ts'

const pc = (v: number) => `${Math.round(v * 100)}%`, SHADE: Record<string, string> = { web: 'var(--c1)', orders: 'var(--c2)', search: 'var(--c3)', jobs: 'var(--c4)' }
export default function PackLab() {
  const [f, setF] = useState(3), [spare, setSpare] = useState(false), r = pack(f, spare), l = lose(r)
  return <div className="lab">
    <div className="stack g28">
      <Slider id="fx" label="Teams request this many times what they use" value={f} min={0.6} max={4} step={0.2} show={`${f.toFixed(1)}x`} onChange={v => setF(+v.toFixed(1))} />
      <div className="opts"><button aria-pressed={spare} onClick={() => setSpare(!spare)}>Keep one empty node ready</button></div>
      <p className="quiet">The scheduler only looks at requests. It never sees what a pod really uses. Find the request level where the cluster is cheap and still survives lunch and a dead node.</p>
    </div>
    <div className="stack g28">
      <div role="status"><h2 className={r.hot ? 'bad' : r.slow || l.pending ? '' : 'good'}>{r.hot ? 'At lunch, pods are killed for memory' : r.slow ? 'At lunch, everything gets slow' : l.pending ? 'Fine, until a node dies' : r.cpu < 0.3 ? 'Safe, and mostly empty' : 'A good fit'}</h2></div>
      <Gauges items={[{ v: r.nodes.length, label: 'Nodes' }, { v: `$${r.cost.toLocaleString('en')}`, label: 'A month' }, { v: pc(r.askedCpu), label: 'CPU requested' }, { v: pc(r.cpu), label: 'CPU used' }]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))', gap: 12 }} role="img" aria-label={`${r.nodes.length} nodes and the memory requested on each`}>{r.nodes.map((n, i) => <div key={i} className="stack g8"><div style={{ height: 120, border: '1px solid var(--edge)', display: 'flex', flexDirection: 'column-reverse' }}>{n.pods.map((p, j) => <div key={j} style={{ height: `${(p.mem / NODE.mem) * 100}%`, borderTop: '1px solid var(--bg)', background: `linear-gradient(90deg, ${SHADE[p.app]} ${Math.min(100, 100 / f)}%, var(--line) ${Math.min(100, 100 / f)}%)` }} />)}</div><span className="small quiet">Node {i + 1}, {n.pods.length} pods</span></div>)}</div>
      <Legend items={[...Object.entries(SHADE).map(([k, c]): [string, string] => [c, `Used by ${k}`]), ['var(--line)', 'Requested, paid for and empty']]} />
      <p className="small quiet">Each block is a pod, as tall as the memory it requested.</p>
      <ul className="stack g8" style={{ paddingLeft: 20 }}>
        <li>Losing the fullest node: {l.pending ? `${l.moved} pods move, and ${l.pending} have nowhere to go until a new node arrives.` : `all ${l.moved} pods find room on the others.`}</li>
        <li>At lunch: {r.hot ? `${r.hot} node${r.hot > 1 ? 's' : ''} run out of memory, and the kernel picks what dies.` : r.slow ? `${r.slow} node${r.slow > 1 ? 's' : ''} run out of CPU. Nothing dies, and everything waits.` : 'there is room for the peak.'}</li></ul>
    </div>
  </div>
}
