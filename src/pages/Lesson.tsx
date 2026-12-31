import { Suspense, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { allLessons, idx, lessonsOf, load, partOf } from '../data.ts'
import { useKeys, useLoad, useTitle } from '../hooks.ts'
import { finish, undo, useStore } from '../store.ts'
import type { LessonFile, Segment } from '../types.ts'
import { artOf } from '../look.ts'
import { Glyph, SceneView } from '../scene/Scene.tsx'
import { Ask, Bar, Cards, Html, LEVEL, Loading, Open, Sources, Tick } from '../ui.tsx'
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
    case 'scene': return <figure className="slab"><SceneView scene={s.data} label={s.data.caption ?? 'Diagram'} />{s.data.caption && <figcaption className="quiet">{s.data.caption}</figcaption>}</figure>
    case 'widget': { const W = widgets[s.data.id]; return W ? <div className="slab"><Suspense fallback={<p className="quiet">Loading</p>}><W /></Suspense></div> : null }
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
  const ids = p ? lessonsOf(p) : [], end = () => finish(`learn/${id}`, `lesson: ${meta.title}`)
  return <article key={id}><div className="along" aria-hidden="true" /><div className="in band read" style={{ paddingTop: 'clamp(20px,3vw,44px)' }}>
    <div className="stack gl">
      <div className="prose"><p className="small quiet">{p && <Link to={`/course/${p.id}`}>{p.title}</Link>}, lesson {n} of {ids.length}. {LEVEL[meta.level]}, {meta.minutes} minutes</p><h1>{meta.title}</h1></div>
      {f.segs.map((s, i) => <Seg key={i} s={s} id={`${id}#p${i}`} />)}
      {meta.check.length > 0 && <div className="prose"><h2>Check yourself</h2>{meta.check.map((q, i) => <div key={i} className="aside"><Ask id={`${id}#${i}`} q={q} /></div>)}</div>}
      <div className="prose"><Sources list={meta.sources} verified={meta.verified} applies={meta.applies} />
        <p className="small quiet noprint"><a href={`https://github.com/twilighty-abhi/running-Dev/edit/main/content/lessons/${id}.md`}>Improve this lesson</a> or <a href={`https://github.com/twilighty-abhi/running-Dev/issues/new?template=content.yml&title=${encodeURIComponent(`Mistake in ${id}`)}`}>report a mistake</a>.</p></div>
    </div>
    {p && <aside className="nearby" aria-label={`Lessons in ${p.title}`}><Glyph k={artOf(p.id)} size={104} /><h3>{p.title}</h3><Bar n={ids.filter(x => done[`learn/${x}`]).length} of={ids.length} label={`${ids.filter(x => done[`learn/${x}`]).length} of ${ids.length} lessons done`} />
      <ol>{ids.map(x => <li key={x}><Link to={`/learn/${x}`} aria-current={x === id ? 'page' : undefined}><Tick on={!!done[`learn/${x}`]} />{idx.lessons[x].title}</Link></li>)}</ol></aside>}
  </div>
  <div className="onward sun"><div className="in"><div className="stack g8"><p>{is ? 'You have finished this one.' : 'That is the lesson.'} {next ? 'Next up:' : ''}</p><h2>{next ? idx.lessons[next].title : meta.next ? 'Now try it for real' : 'You reached the end'}</h2>{next && <Html html={idx.lessons[next].summary} />}</div>
    <div className="row">{is && <button onClick={() => undo(`learn/${id}`)}>Mark as not done</button>}{next ? <Link className="btn go" to={`/learn/${next}`} onClick={end}>{is ? 'Next lesson' : 'Done, next lesson'}</Link> : meta.next ? <Link className="btn go" to={meta.next} onClick={end}>Try it</Link> : !is && <button className="go" onClick={end}>Mark as done</button>}</div></div></div>
  </article>
}
export function Companies() {
  useTitle('How others do it')
  const all = Object.entries(idx.companies).sort((a, b) => a[1].order - b[1].order)
  return <><Open title="How others do it" art="bucket"><p>What is public about how well-known teams build and run systems, and what a smaller team can and cannot copy.</p></Open>
    <div className="in band"><Cards rows={all.map(([i, c], n) => ({ to: `/companies/${i}`, k: (['repo', 'box', 'monitor', 'people', 'vm', 'cdn', 'pipeline', 'registry', 'bill', 'switch', 'server', 'control', 'bucket', 'gate', 'disk'] as const)[n % 15], t: c.title, s: c.summary }))} /></div></>
}
export function Company() {
  const { id = '' } = useParams(), f = useLoad<LessonFile>(load.company(id), id)
  useTitle(f?.meta.title)
  if (f === null) return <NotFound />
  if (!f) return <Loading />
  return <article ><div className="in band stack gl"><div className="prose"><p className="small quiet"><Link to="/companies">How others do it</Link></p><h1>{f.meta.title}</h1></div>{f.segs.map((s, i) => <Seg key={i} s={s} id={`company/${id}#p${i}`} />)}<div className="prose"><Sources list={f.meta.sources} verified={f.meta.verified} /><p className="small quiet">Written from public sources. Not affiliated with or endorsed by the company.</p></div></div></article>
}
export function Capstones() {
  useTitle('Capstones')
  const { done } = useStore(), all = Object.entries(idx.capstones).sort((a, b) => a[1].order - b[1].order)
  return <><Open title="Capstones" art="flag"><p>Projects with no single right answer. Build or write first, score yourself with the rubric, then compare.</p></Open>
    <div className="in band"><Cards wide rows={all.map(([i, c]) => ({ to: `/capstones/${i}`, k: 'flag', t: c.title, s: c.summary, foot: done[`capstones/${i}`] ? 'Done' : c.time }))} /></div></>
}
export function Capstone() {
  const { id = '' } = useParams(), f = useLoad<LessonFile>(load.capstone(id), id)
  useTitle(f?.meta.title)
  if (f === null) return <NotFound />
  if (!f) return <Loading />
  return <article  key={id}><div className="in band stack gl"><div className="prose"><p className="small quiet"><Link to="/capstones">Capstones</Link></p><h1>{f.meta.title}</h1></div>{f.segs.map((s, i) => <Seg key={i} s={s} id={`capstones/${id}#p${i}`} />)}</div></article>
}
