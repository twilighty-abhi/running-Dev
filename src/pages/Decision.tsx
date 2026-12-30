import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { idx, load } from '../data.ts'
import { useLoad, useTitle } from '../hooks.ts'
import { patch } from '../scene/geometry.ts'
import { SceneView } from '../scene/Scene.tsx'
import { answer, finish } from '../store.ts'
import type { IncidentFile } from '../types.ts'
import { Gauges, Head, Html, Loading, Sources } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Decision() {
  const { id = '' } = useParams(), f = useLoad<IncidentFile>(load.incident(id), id)
  useTitle(f?.title)
  return f === null ? <NotFound /> : !f ? <Loading /> : <Body key={id} id={id} f={f} />
}
const WORD = { best: 'This is the one', ok: 'It works, at a price', bad: 'This makes it worse, or changes nothing' }
function Body({ id, f }: { id: string; f: IncidentFile }) {
  const [sel, setSel] = useState<number>(), [conf, setConf] = useState<number>(), [look, setLook] = useState<number>()
  const o = look !== undefined ? f.options[look] : undefined, all = useMemo(() => [f.scene, ...f.options.map(x => patch(f.scene, x.set, x.links))], [f])
  const lock = (c: number) => { setConf(c); setLook(sel); answer(`incident/${id}`, c, f.options[sel!].verdict === 'best'); finish(`incidents/${id}`, `decision: ${f.title}`) }
  return <div className="in band stack gl">
    <Head title={f.title} back={<Link to="/practice">Practice</Link>}><Html html={f.brief} className="stack" /></Head>
    <div className="play">
      <div className="stack g20"><h2><Html inline html={f.ask} /></h2>
        <div className="opts">{f.options.map((x, i) => <button key={i} aria-pressed={(conf ? look : sel) === i} className={conf ? (x.verdict === 'best' ? 'yes' : x.verdict === 'bad' && i === sel ? 'no' : '') : ''} onClick={() => (conf ? setLook(i) : setSel(i))}><Html inline html={x.text} /></button>)}</div>
        {!conf && sel !== undefined && <div className="row"><span className="quiet">How sure are you?</span>{[50, 70, 90].map(c => <button key={c} onClick={() => lock(c)}>{c}%</button>)}</div>}
        {conf && <p className="small quiet">Choose any other answer to see how it would have gone.</p>}
      </div>
      <div className="stack g20 stage"><Gauges items={f.metrics.map(m => ({ v: o?.metrics?.[m.id] ?? m.v, label: m.label, tone: !o && m.bad ? 'bad' : '' }))} /><SceneView scene={look === undefined ? all[0] : all[look + 1]} fit={all} label={o ? o.title : 'The system now'} /></div>
    </div>
    {o && <div className="result stack g28" role="status"><div className="stack"><p className={o.verdict === 'best' ? 'good verdict' : o.verdict === 'bad' ? 'bad verdict' : 'popc verdict'}>{WORD[o.verdict]}</p><h2>{o.title}</h2><Html html={`<p>${o.why}</p>`} /></div>
      <div className="two"><div className="stack"><h3>Ask these first next time</h3><ol className="stack g8" style={{ paddingLeft: 22 }}>{f.thinking.map((t, i) => <li key={i}><Html inline html={t} /></li>)}</ol></div><div className="stack"><h3>Take this with you</h3><Html html={`<p>${f.takeaway}</p>`} />{f.lessons?.filter(l => idx.lessons[l]).map(l => <p key={l}><Link to={`/learn/${l}`}>{idx.lessons[l].title}</Link></p>)}{f.sources && <Sources list={f.sources} />}</div></div></div>}
  </div>
}
