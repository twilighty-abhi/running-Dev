import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { idx, load, partOf } from '../data.ts'
import { useKeys, useLoad, useTitle } from '../hooks.ts'
import { frames } from '../scene/geometry.ts'
import { SceneView } from '../scene/Scene.tsx'
import { finish } from '../store.ts'
import type { StoryFile } from '../types.ts'
import { Ask, Gauges, Html, Loading, Sources } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Story() {
  const { id = '' } = useParams(), f = useLoad<StoryFile>(load.story(id), id)
  useTitle(f?.title)
  return f === null ? <NotFound /> : !f ? <Loading /> : <Player key={id} id={id} f={f} />
}
function Player({ id, f }: { id: string; f: StoryFile }) {
  const [q, setQ] = useSearchParams(), n = f.steps.length, at = Math.min(n, Math.max(1, Number(q.get('step')) || 1)) - 1
  const all = useMemo(() => frames(f.scene, f.steps), [f]), [asked, setAsked] = useState<Record<number, boolean>>({})
  const step = f.steps[at], hold = !!step.ask && !asked[at], p = partOf(f.part)
  const go = (i: number) => { if (i >= 0 && i < n) setQ({ step: String(i + 1) }, { replace: true, preventScrollReset: true }) }
  useKeys((k, e) => { if (k === 'ArrowRight' && !hold) { e.preventDefault(); go(at + 1) } if (k === 'ArrowLeft') { e.preventDefault(); go(at - 1) } })
  useEffect(() => { if (at === n - 1) finish(`stories/${id}`, `story: ${f.title}`) }, [at, n, id, f.title])
  // Metrics carry forward from the last step that set them.
  const vals: Record<string, string> = {}; for (const s of f.steps.slice(0, at + 1)) Object.assign(vals, s.metrics)
  return <div className="in band stack g28">
    <div className="stack g8"><p className="small quiet">{p && <Link to={`/course/${p.id}`}>{p.title}</Link>}, story, {f.minutes} minutes</p><h1>{f.title}</h1></div>
    <nav className="rail" aria-label="Steps">{f.steps.map((s, i) => <button key={i} aria-current={i === at ? 'step' : undefined} className={i < at ? 'seen' : ''} onClick={() => go(i)}>{s.short}</button>)}</nav>
    <div className="play">
      <div className="txt" aria-live="polite"><h2>{step.title}</h2>
        {hold ? <Ask key={at} id={`story/${id}#${at}`} q={step.ask!} onDone={() => setAsked({ ...asked, [at]: true })} /> : <>{step.ask && <p className="small quiet">You answered. Here is what happens.</p>}<Html html={step.text} /></>}
        <div className="row" style={{ marginTop: 8 }}><button onClick={() => go(at - 1)} disabled={!at}>Back</button>{at < n - 1 ? <button className="go pop" onClick={() => go(at + 1)} disabled={hold}>Next</button> : null}<span className="small quiet">{at + 1} of {n}</span></div>
      </div>
      <div className="stack g20 stage">
        {f.metrics && <Gauges items={f.metrics.map(m => ({ v: vals[m.id] ?? '-', label: m.label, tone: step.bad?.includes(m.id) ? 'bad' : '' }))} />}
        <SceneView scene={hold ? all[Math.max(0, at - 1)] : all[at]} fit={all} label={`${step.title}. ${Object.values(all[at].nodes).filter(x => x.n).map(x => `${x.n}${x.s && x.s !== 'ok' ? ` (${x.s})` : ''}`).join(', ')}`} />
      </div>
    </div>
    {at === n - 1 && !hold && <div className="two result"><div className="stack"><h3>Take this with you</h3><Html html={`<p>${f.takeaway}</p>`} />{f.lessons?.filter(l => idx.lessons[l]).map(l => <p key={l}><Link to={`/learn/${l}`}>{idx.lessons[l].title}</Link></p>)}</div><div className="stack small quiet"><Html html={`<p>${f.note}</p>`} />{f.sources && <Sources list={f.sources} verified={f.verified} />}</div></div>}
  </div>
}
