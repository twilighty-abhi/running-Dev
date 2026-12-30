import { Link, useParams } from 'react-router-dom'
import { byPart, idx } from '../data.ts'
import { drills } from '../drills/index.ts'
import { useTitle } from '../hooks.ts'
import { labs } from '../labs/catalog.ts'
import { simById, sims, today } from '../sims/index.ts'
import { Player } from '../sims/Player.tsx'
import { useStore } from '../store.ts'
import { Head, Html } from '../ui.tsx'
import { NotFound } from '../App.tsx'

type Row = { to: string; t: string; s: string; end?: string; done?: boolean }
const List = ({ title, intro, rows }: { title: string; intro: string; rows: Row[] }) => rows.length ? <div className="stack g20"><div className="stack g8"><h2>{title}</h2><p className="quiet">{intro}</p></div><ul className="list">{rows.map(r => <li key={r.to}><Link className="item" to={r.to}><span><b>{r.t}</b><br /><Html inline className="quiet" html={r.s} /></span><span className={r.done ? 'popc' : ''}>{r.end}</span></Link></li>)}</ul></div> : null
export function Practice() {
  useTitle('Practice')
  const s = useStore(), t = today()
  const best = (id: string) => { const w = s.runs.filter(r => r.sim === id && r.won).map(r => r.burn); return w.length ? Math.min(...w) : undefined }
  const mark = (p: string, m: number) => ({ end: s.done[p] ? 'Done' : `${m} min`, done: !!s.done[p] })
  return <div className="in band stack gx">
    <div className="top"><Head title="Practice"><p>Make the call before you read the answer. Getting it wrong here costs nothing.</p></Head><Link className="btn go pop" to="/incident">Today's page</Link></div>
    <List title="Live incidents" intro="The clock runs and the graphs move. One of them is today's page for everyone." rows={sims.map(x => { const b = best(x.id); return { to: `/incident/${x.id}`, t: x.title, s: x.summary, end: b !== undefined ? `Best: ${b}% of budget` : x.id === t.id ? 'Today' : 'Not played', done: b !== undefined } })} />
    <List title="Real outages" intro="What happened, minute by minute, from the companies' own reports. Decide before you see what they did." rows={byPart(idx.replays).map(([i, e]) => ({ to: `/replays/${i}`, t: e.title, s: e.summary, ...mark(`replays/${i}`, e.minutes) }))} />
    <List title="Decisions" intro="One situation, several reasonable answers." rows={byPart(idx.incidents).map(([i, e]) => ({ to: `/incidents/${i}`, t: e.title, s: e.summary, ...mark(`incidents/${i}`, e.minutes) }))} />
    <List title="Labs" intro="Models you can push until they break." rows={labs.map(l => ({ to: `/labs/${l.id}`, t: l.title, s: l.summary, end: s.done[`labs/${l.id}`] ? 'Done' : '', done: !!s.done[`labs/${l.id}`] }))} />
    <List title="Number drills" intro="Fresh numbers every round, until estimating is a reflex." rows={drills.map(d => ({ to: `/drills/${d.id}`, t: d.title, s: d.summary, end: s.done[`drills/${d.id}`] ? 'Done' : '', done: !!s.done[`drills/${d.id}`] }))} />
    <List title="Stories" intro="One idea at a time, with the system moving beside it." rows={byPart(idx.stories).map(([i, e]) => ({ to: `/stories/${i}`, t: e.title, s: e.summary, ...mark(`stories/${i}`, e.minutes) }))} />
    <List title="Capstones" intro="Projects that pull several parts together. Build, then score yourself." rows={Object.entries(idx.capstones).sort((a, b) => a[1].order - b[1].order).map(([i, e]) => ({ to: `/capstones/${i}`, t: e.title, s: e.summary, end: s.done[`capstones/${i}`] ? 'Done' : e.time, done: !!s.done[`capstones/${i}`] }))} />
    <List title="Blueprints" intro="Whole systems, grown one stage at a time." rows={byPart(idx.blueprints).map(([i, e]) => ({ to: `/blueprints/${i}`, t: e.title, s: e.summary, end: `${e.steps} stages` }))} />
  </div>
}
export function Live() {
  const { id } = useParams(), sim = id ? simById(id) : today()
  useTitle(sim?.title)
  if (!sim) return <NotFound />
  return <div className="in band stack gl"><Head title={sim.title} back={id ? <Link to="/practice">Practice</Link> : "Today's page"}><p>{sim.brief}</p></Head><Player key={sim.id} sim={sim} /></div>
}
