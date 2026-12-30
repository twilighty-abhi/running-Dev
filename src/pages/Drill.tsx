import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { drillById, fmt, rng } from '../drills/index.ts'
import { useTitle } from '../hooks.ts'
import { finish } from '../store.ts'
import { Head } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function DrillPage() {
  const d = drillById(useParams().id!), [seed, setSeed] = useState(() => Date.now() % 1e9), [i, setI] = useState(0), [v, setV] = useState(''), [res, setRes] = useState<boolean>(), [score, setScore] = useState<boolean[]>([])
  useTitle(d?.title)
  const qs = useMemo(() => d?.round(rng(seed)) ?? [], [d, seed])
  if (!d) return <NotFound />
  const q = qs[i], over = i >= qs.length
  const check = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(v.replace(/[, ]/g, '')); if (!v.trim() || !Number.isFinite(n)) return
    const ok = q.within === 1 ? Math.round(n) === Math.round(q.answer) : n > 0 && n / q.answer <= q.within * 1.001 && q.answer / n <= q.within * 1.001
    setRes(ok); setScore([...score, ok]); if (i === qs.length - 1) finish(`drills/${d.id}`, `drill: ${d.title}, ${[...score, ok].filter(Boolean).length} of ${qs.length}`)
  }
  const again = () => { setSeed(seed + 7919); setI(0); setV(''); setRes(undefined); setScore([]) }
  return <div className="in band stack gl">
    <Head title={d.title} back={<Link to="/practice">Practice</Link>}><p>{d.summary} {d.rule}</p></Head>
    <div className="lab" style={{ gridTemplateColumns: 'minmax(0,7fr) minmax(0,4fr)' }}>
      {over ? <div className="stack g20"><span className="big">{score.filter(Boolean).length} of {qs.length}</span><p className="quiet">{score.every(Boolean) ? 'All right. Try another round without writing anything down.' : 'Another round has fresh numbers. The method stays the same.'}</p><div><button className="go pop" onClick={again}>Another round</button></div></div>
        : <form className="stack g20" onSubmit={check}><p style={{ fontSize: 21, lineHeight: 1.5 }}><label htmlFor="ans" style={{ fontWeight: 600 }}>{q.q}</label></p>
          <div className="row"><input id="ans" type="text" inputMode="decimal" autoComplete="off" value={v} disabled={res !== undefined} onChange={e => setV(e.target.value)} style={{ width: 180 }} /><span className="quiet">{q.unit}</span></div>
          {res === undefined ? <div className="row"><button className="go">Check</button><span className="small quiet">{i + 1} of {qs.length}</span></div>
            : <div className="stack" role="status"><p className={`verdict ${res ? 'good' : 'bad'}`}>{res ? 'Right' : 'Not quite'}: {fmt(q.answer)} {q.unit}</p><ol className="stack g8" style={{ paddingLeft: 22 }}>{q.work.map(w => <li key={w}>{w}</li>)}</ol><div><button type="button" autoFocus className="go" onClick={() => { setI(i + 1); setV(''); setRes(undefined) }}>{i === qs.length - 1 ? 'See the score' : 'Next'}</button></div></div>}</form>}
      <div className="stack"><h3>Handy</h3><ul className="stack g8 quiet" style={{ paddingLeft: 20 }}>{d.handy.map(h => <li key={h}>{h}</li>)}</ul></div>
    </div>
  </div>
}
