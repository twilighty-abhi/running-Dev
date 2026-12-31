import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { idx, load, partOf } from '../data.ts'
import { useLoad, useTitle } from '../hooks.ts'
import { frames } from '../scene/geometry.ts'
import { SceneView } from '../scene/Scene.tsx'
import type { BlueprintFile } from '../types.ts'
import { Head, Html, Loading, Seg } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Blueprint() {
  const { id = '' } = useParams(), f = useLoad<BlueprintFile>(load.blueprint(id), id)
  useTitle(f?.title)
  return f === null ? <NotFound /> : !f ? <Loading /> : <Body key={id} f={f} />
}
function Body({ f }: { f: BlueprintFile }) {
  const [at, setAt] = useState(0), [sel, setSel] = useState<string>(), all = useMemo(() => frames(f.scene, f.stages), [f]), s = f.stages[at], scene = all[at]
  const about = Object.keys(scene.nodes).filter(i => scene.nodes[i].about), pick = sel && scene.nodes[sel]?.about ? sel : about.find(i => !all[at - 1]?.nodes[i]) ?? about[0], n = pick ? scene.nodes[pick] : undefined
  return <div className="in band stack gl">
    <Head title={f.title} back={<Link to={`/course/${f.part}`}>{partOf(f.part)?.title}</Link>}><Html html={`<p>${f.summary}</p>`} /></Head>
    <Seg label="Stage" value={at} options={f.stages.map((x, i) => [i, x.users])} onPick={v => { setAt(v); setSel(undefined) }} />
    <div className="view"><SceneView scene={scene} selected={pick} onSelect={setSel} label={`${f.title}: ${s.title}`} /><div className="stack" aria-live="polite" style={{ minHeight: 190, alignContent: 'center' }}>{n && <><h2>{n.n}</h2><Html html={n.about!} className="quiet" /></>}</div></div>
    <dl className="facts wide">{[['Costs about', s.cost], ['Who gets paged', s.page], ['What you leave out', s.skip]].map(([a, x]) => <div key={a}><dt>{a}</dt><dd>{x}</dd></div>)}</dl>
    <div className="two"><div className="stack"><h2>{s.title}</h2>{s.trigger && <><h3>What forced it</h3><Html html={s.trigger} /></>}<Html html={s.text} className="stack" /></div><div className="stack"><h3>Signs that you are outgrowing it</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{s.watch.map((w, i) => <li key={i}><Html inline html={w} /></li>)}</ul>{at < f.stages.length - 1 && <div style={{ marginTop: 12 }}><button className="go pop" onClick={() => { setAt(at + 1); setSel(undefined) }}>Next: {f.stages[at + 1].users}</button></div>}</div></div>
    <div className="two result"><div className="stack"><h3>How to think about it</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{f.thinking.map((t, i) => <li key={i}><Html inline html={t} /></li>)}</ul></div><div className="stack small quiet"><Html html={f.assumes} />{f.lessons?.filter(l => idx.lessons[l]).map(l => <p key={l}><Link to={`/learn/${l}`}>{idx.lessons[l].title}</Link></p>)}</div></div>
  </div>
}
