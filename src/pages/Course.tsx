import { Link, useParams } from 'react-router-dom'
import { byPart, idx, lessonsOf, partOf, parts, progress } from '../data.ts'
import { drills } from '../drills/index.ts'
import { useTitle } from '../hooks.ts'
import { labs } from '../labs/catalog.ts'
import { sims } from '../sims/index.ts'
import { useStore } from '../store.ts'
import { Head, Html, LEVEL } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Course() {
  useTitle('Course')
  const { done } = useStore(), total = parts.reduce((a, p) => a + lessonsOf(p).length, 0)
  return <div className="in band stack gl">
    <Head title="The course"><p>{total} lessons in {parts.filter(p => lessonsOf(p).length).length} parts. Take them in order, or start where it hurts. Every lesson opens with a question, so you find out quickly whether you need it.</p></Head>
    <ul className="list">{parts.map(p => { const g = progress(p, done); return <li key={p.id}>{g.of ? <Link className="item" to={`/course/${p.id}`}><span><b>{p.title}</b><br /><Html inline className="quiet" html={p.summary} /></span><span className={g.learned ? 'popc' : ''}>{g.n === g.of ? 'Done' : g.n ? `${g.n} of ${g.of}` : `${g.of} lessons`}</span></Link> : <div className="item"><span className="quiet"><b>{p.title}</b><br /><Html inline html={p.summary} /></span><span>Being written</span></div>}</li> })}</ul>
  </div>
}
export function PartPage() {
  const p = partOf(useParams().part!), { done } = useStore()
  useTitle(p?.title)
  if (!p) return <NotFound />
  const ids = lessonsOf(p), first = ids.find(i => !done[`learn/${i}`]) ?? ids[0], g = progress(p, done)
  const extra: [string, string, string, string][] = [
    ...byPart(idx.stories, p.id).map(([i, e]) => [`/stories/${i}`, e.title, 'Story', `stories/${i}`] as [string, string, string, string]),
    ...labs.filter(l => l.part === p.id).map(l => [`/labs/${l.id}`, l.title, 'Lab', `labs/${l.id}`] as [string, string, string, string]),
    ...sims.filter(x => x.part === p.id).map(x => [`/incident/${x.id}`, x.title, 'Live incident', ''] as [string, string, string, string]),
    ...byPart(idx.incidents, p.id).map(([i, e]) => [`/incidents/${i}`, e.title, 'Decision', `incidents/${i}`] as [string, string, string, string]),
    ...byPart(idx.replays, p.id).map(([i, e]) => [`/replays/${i}`, e.title, 'Real outage', `replays/${i}`] as [string, string, string, string]),
    ...drills.filter(d => d.part === p.id).map(d => [`/drills/${d.id}`, d.title, 'Drill', `drills/${d.id}`] as [string, string, string, string]),
    ...byPart(idx.blueprints, p.id).map(([i, e]) => [`/blueprints/${i}`, e.title, 'Blueprint', ''] as [string, string, string, string]),
    ...(idx.cheatsheets.includes(p.id) ? [[`/cheatsheets/${p.id}`, 'One-page summary', 'Cheatsheet', ''] as [string, string, string, string]] : []),
  ]
  return <div className="in band stack gx">
    <div className="top"><Head title={p.title} back={<Link to="/course">The course</Link>}><Html html={`<p>${p.summary}</p>`} /></Head>{first && <Link className="btn go pop" to={`/learn/${first}`}>{g.n ? (g.n === g.of ? 'Read again' : 'Continue') : 'Start'}</Link>}</div>
    <div className="stack g20"><h2>Lessons</h2>{ids.length ? <ul className="list">{ids.map(i => { const l = idx.lessons[i]; return <li key={i}><Link className="item" to={`/learn/${i}`}><span><b>{l.title}</b><br /><Html inline className="quiet" html={l.summary} /></span><span>{done[`learn/${i}`] ? <span className="popc">Done</span> : `${LEVEL[l.level]}, ${l.minutes} min`}</span></Link></li> })}</ul> : <p className="quiet">This part is being written.</p>}</div>
    {extra.length > 0 && <div className="stack g20"><h2>Try it</h2><ul className="list">{extra.map(([u, t, k, path]) => <li key={u}><Link className="item" to={u}><b>{t}</b><span>{path && done[path] ? <span className="popc">Done</span> : k}</span></Link></li>)}</ul></div>}
  </div>
}
