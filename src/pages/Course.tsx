import { Link, useParams } from 'react-router-dom'
import { allLessons, byPart, idx, lessonsOf, nextLesson, partOf, parts, progress } from '../data.ts'
import { drills } from '../drills/index.ts'
import { useTitle } from '../hooks.ts'
import { labs } from '../labs/catalog.ts'
import { artOf, legs } from '../look.ts'
import { Glyph } from '../scene/Scene.tsx'
import { sims } from '../sims/index.ts'
import { useStore } from '../store.ts'
import { Bar, Html, LEVEL, Open, Tick } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Course() {
  useTitle('Course')
  const { done } = useStore(), n = allLessons.filter(i => done[`learn/${i}`]).length, next = nextLesson(done), here = next?.split('/')[0]
  const from = legs.map(l => parts.findIndex(p => p.id === l.from))
  return <>
    <Open title="The course" art="cdn" action={next && <div className="row"><Link className="btn go" to={`/learn/${next}`}>{n ? 'Continue' : 'Start the first lesson'}</Link>{n > 0 && <span>{n} of {allLessons.length} lessons done</span>}</div>}><p>{allLessons.length} lessons in {parts.length} parts. Take them in order, or start where it hurts. Every lesson opens with a question, so you find out quickly whether you need it.</p></Open>
    <div className="in band stack gx">{legs.map((l, i) => <section key={l.from} className="stack g20"><div className="stack g8"><h2>{l.title}</h2><p className="quiet">{l.about}</p></div>
      <ul className="cards wide">{parts.slice(from[i], from[i + 1]).map(p => { const g = progress(p, done); return <li key={p.id}><Link className={`card ${p.id === here ? 'here' : ''}`} to={`/course/${p.id}`}><Glyph k={artOf(p.id)} size={96} /><span><b>{p.title}</b><Html inline className="quiet" html={p.summary} /></span>
        <span className="foot stack g8"><span className="pips" aria-hidden="true">{lessonsOf(p).map(x => <i key={x} className={done[`learn/${x}`] ? 'on' : x === next ? 'next' : ''} />)}</span><span className="quiet">{g.n === g.of ? 'All done' : g.n ? `${g.n} of ${g.of} lessons` : `${g.of} lessons`}{p.id === here ? (n ? ', you are here' : ', start here') : ''}</span></span></Link></li> })}</ul></section>)}</div>
  </>
}
export function PartPage() {
  const p = partOf(useParams().part!), { done } = useStore()
  useTitle(p?.title)
  if (!p) return <NotFound />
  const ids = lessonsOf(p), first = ids.find(i => !done[`learn/${i}`]) ?? ids[0], g = progress(p, done)
  type X = [string, string, string, string]
  const extra: X[] = [
    ...sims.filter(x => x.part === p.id).map(x => [`/incident/${x.id}`, x.title, 'Live incident', ''] as X),
    ...labs.filter(l => l.part === p.id).map(l => [`/labs/${l.id}`, l.title, 'Lab', `labs/${l.id}`] as X),
    ...byPart(idx.stories, p.id).map(([i, e]) => [`/stories/${i}`, e.title, 'Story', `stories/${i}`] as X),
    ...byPart(idx.incidents, p.id).map(([i, e]) => [`/incidents/${i}`, e.title, 'Decision', `incidents/${i}`] as X),
    ...byPart(idx.replays, p.id).map(([i, e]) => [`/replays/${i}`, e.title, 'Real outage', `replays/${i}`] as X),
    ...drills.filter(d => d.part === p.id).map(d => [`/drills/${d.id}`, d.title, 'Number drill', `drills/${d.id}`] as X),
    ...byPart(idx.blueprints, p.id).map(([i, e]) => [`/blueprints/${i}`, e.title, 'Blueprint', ''] as X),
    ...(idx.cheatsheets.includes(p.id) ? [[`/cheatsheets/${p.id}`, 'One-page summary', 'Cheatsheet', ''] as X] : []),
  ]
  return <>
    <Open title={p.title} back={<Link to="/course">The course</Link>} art={artOf(p.id)} action={first && <div className="row"><Link className="btn go" to={`/learn/${first}`}>{g.n ? (g.n === g.of ? 'Read again' : 'Continue') : 'Start this part'}</Link><span>{g.n ? `${g.n} of ${g.of} done` : `${ids.reduce((a, i) => a + idx.lessons[i].minutes, 0)} minutes of reading`}</span></div>}><Html html={`<p>${p.summary}</p>`} /></Open>
    <div className="in band split">
      <div className="stack g20"><h2>Lessons</h2>{g.n > 0 && <Bar n={g.n} of={g.of} label={`${g.n} of ${g.of} lessons done`} />}<ul className="list">{ids.map(i => { const l = idx.lessons[i]; return <li key={i}><Link className="item tick" to={`/learn/${i}`}><Tick on={!!done[`learn/${i}`]} /><span><b>{l.title}</b><br /><Html inline className="quiet" html={l.summary} /></span><span>{LEVEL[l.level]}, {l.minutes} min</span></Link></li> })}</ul></div>
      {extra.length > 0 && <aside className="side"><h2>Get your hands on it</h2><p className="quiet small">Play these at any point. You do not need the lessons first.</p><ul>{extra.map(([u, t, k, path]) => <li key={u}><Link className="item" to={u}><span><b>{t}</b><br /><span className="small quiet">{k}{path && done[path] ? ', done' : ''}</span></span></Link></li>)}</ul></aside>}
    </div>
  </>
}
