import { Suspense, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { allLessons, idx, lessonsOf, load, partOf } from '../data.ts'
import { useKeys, useLoad, useTitle } from '../hooks.ts'
import { SceneView } from '../scene/Scene.tsx'
import { finish, undo, useStore } from '../store.ts'
import type { LessonFile, Segment } from '../types.ts'
import { Ask, Head, Html, LEVEL, Loading, Sources } from '../ui.tsx'
import { widgets } from '../widgets/index.tsx'
import { NotFound } from '../App.tsx'
import { useNavigate } from 'react-router-dom'

function Seg({ s, id }: { s: Segment; id: string }) {
  switch (s.t) {
    case 'html': return <Html className="prose" html={s.html} />
    case 'predict': return <div className="prose aside"><Ask id={id} q={s.data} /></div>
    case 'reveal': return <details className="prose aside"><summary style={{ cursor: 'pointer', fontWeight: 700 }}>Compare with a strong answer, once yours is written</summary><Html className="stack" html={s.data.text} /></details>
    case 'rubric': return <Rubric id={id} must={s.data.must} />
    case 'note': return <Html className="prose aside" html={s.data.text} />
    case 'size': return <div className="prose"><h2>What to do at your size</h2><dl className="rows">{([['Small', 'about 100 users', s.data.small], ['Medium', 'about 10,000', s.data.medium], ['Large', '1,000,000 or more', s.data.large]] as const).map(([a, b, h]) => <div key={a}><dt>{a}<br /><span className="small quiet" style={{ fontWeight: 500 }}>{b}</span></dt><dd><Html inline html={h} /></dd></div>)}</dl></div>
    case 'scene': return <figure className="dark slab"><SceneView scene={s.data} label={s.data.caption ?? 'Diagram'} />{s.data.caption && <figcaption className="quiet">{s.data.caption}</figcaption>}</figure>
    case 'widget': { const W = widgets[s.data.id]; return W ? <div className="dark slab"><Suspense fallback={<p className="quiet">Loading</p>}><W /></Suspense></div> : null }
  }
}
function Rubric({ id, must }: { id: string; must: string[] }) {
  const [on, setOn] = useState<number[]>([]), flip = (i: number) => { const n = on.includes(i) ? on.filter(x => x !== i) : [...on, i]; setOn(n); if (n.length === must.length) finish(id.split('#')[0], 'capstone: met every point of the rubric') }
  return <div className="prose"><h2>Score it honestly</h2><div className="opts">{must.map((m, i) => <button key={i} aria-pressed={on.includes(i)} onClick={() => flip(i)}><Html inline html={m} /></button>)}</div><p role="status" className="quiet">{on.length} of {must.length}{on.length === must.length ? '. That is a system you can defend.' : ''}</p></div>
}
export function Lesson() {
  const { part = '', slug = '' } = useParams(), id = `${part}/${slug}`, f = useLoad<LessonFile>(load.lesson(id), id), { done } = useStore(), nav = useNavigate()
  useTitle(f?.meta.title)
  const p = partOf(part), at = allLessons.indexOf(id), prev = allLessons[at - 1], next = f?.meta.next ? undefined : allLessons[at + 1], is = !!done[`learn/${id}`]
  useKeys(k => { if (k === '[' && prev) nav(`/learn/${prev}`); if (k === ']' && next) nav(`/learn/${next}`) })
  if (f === null) return <NotFound />
  if (!f) return <Loading />
  const { meta } = f, n = p ? lessonsOf(p).indexOf(id) + 1 : 0
  return <article className="paper" key={id}><div className="in band stack gl">
    <div className="prose"><p className="small quiet">{p && <Link to={`/course/${p.id}`}>{p.title}</Link>}, lesson {n} of {p ? lessonsOf(p).length : 0}. {LEVEL[meta.level]}, {meta.minutes} minutes</p><h1>{meta.title}</h1></div>
    {f.segs.map((s, i) => <Seg key={i} s={s} id={`${id}#p${i}`} />)}
    {meta.check.length > 0 && <div className="prose"><h2>Check yourself</h2>{meta.check.map((q, i) => <Ask key={i} id={`${id}#${i}`} q={q} />)}</div>}
    <div className="prose">
      <div className="row noprint" style={{ marginTop: 12 }}>
        {is ? <button onClick={() => undo(`learn/${id}`)}>Mark as not done</button> : null}
        {next ? <Link className="btn go" to={`/learn/${next}`} onClick={() => finish(`learn/${id}`, `lesson: ${meta.title}`)}>Next: {idx.lessons[next].title}</Link> : meta.next ? <Link className="btn go" to={meta.next} onClick={() => finish(`learn/${id}`, `lesson: ${meta.title}`)}>Try it</Link> : !is && <button className="go" onClick={() => finish(`learn/${id}`, `lesson: ${meta.title}`)}>Mark as done</button>}
      </div>
      <Sources list={meta.sources} verified={meta.verified} applies={meta.applies} />
      <p className="small quiet noprint"><a href={`https://github.com/twilighty-abhi/running-Dev/edit/main/content/lessons/${id}.md`}>Improve this lesson</a> or <a href={`https://github.com/twilighty-abhi/running-Dev/issues/new?template=content.yml&title=${encodeURIComponent(`Mistake in ${id}`)}`}>report a mistake</a>.</p>
    </div>
  </div></article>
}
export function Companies() {
  useTitle('How others do it')
  const all = Object.entries(idx.companies).sort((a, b) => a[1].order - b[1].order)
  return <div className="in band stack gl"><Head title="How others do it"><p>What is public about how well-known teams build and run systems, and what a smaller team can and cannot copy.</p></Head>
    <ul className="list">{all.map(([i, c]) => <li key={i}><Link className="item" to={`/companies/${i}`}><span><b>{c.title}</b><br /><Html inline className="quiet" html={c.summary} /></span><span /></Link></li>)}</ul></div>
}
export function Company() {
  const { id = '' } = useParams(), f = useLoad<LessonFile>(load.company(id), id)
  useTitle(f?.meta.title)
  if (f === null) return <NotFound />
  if (!f) return <Loading />
  return <article className="paper"><div className="in band stack gl"><div className="prose"><p className="small quiet"><Link to="/companies">How others do it</Link></p><h1>{f.meta.title}</h1></div>{f.segs.map((s, i) => <Seg key={i} s={s} id={`company/${id}#p${i}`} />)}<div className="prose"><Sources list={f.meta.sources} verified={f.meta.verified} /><p className="small quiet">Written from public sources. Not affiliated with or endorsed by the company.</p></div></div></article>
}
export function Capstones() {
  useTitle('Capstones')
  const { done } = useStore(), all = Object.entries(idx.capstones).sort((a, b) => a[1].order - b[1].order)
  return <div className="in band stack gl"><Head title="Capstones"><p>Projects with no single right answer. Build or write first, score yourself with the rubric, then compare.</p></Head>
    <ul className="list">{all.map(([i, c]) => <li key={i}><Link className="item" to={`/capstones/${i}`}><span><b>{c.title}</b><br /><Html inline className="quiet" html={c.summary} /></span><span className={done[`capstones/${i}`] ? 'popc' : ''}>{done[`capstones/${i}`] ? 'Done' : c.time}</span></Link></li>)}</ul></div>
}
export function Capstone() {
  const { id = '' } = useParams(), f = useLoad<LessonFile>(load.capstone(id), id)
  useTitle(f?.meta.title)
  if (f === null) return <NotFound />
  if (!f) return <Loading />
  return <article className="paper" key={id}><div className="in band stack gl"><div className="prose"><p className="small quiet"><Link to="/capstones">Capstones</Link></p><h1>{f.meta.title}</h1></div>{f.segs.map((s, i) => <Seg key={i} s={s} id={`capstones/${id}#p${i}`} />)}</div></article>
}
