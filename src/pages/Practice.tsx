import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { byPart, idx } from '../data.ts'
import { drills } from '../drills/index.ts'
import { useTitle } from '../hooks.ts'
import { labs } from '../labs/catalog.ts'
import { artOf } from '../look.ts'
import { simById, sims, today } from '../sims/index.ts'
import { Player } from '../sims/Player.tsx'
import { Trace } from '../sims/Trace.tsx'
import { useStore } from '../store.ts'
import { Cards, Head, Open, type CardRow } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Practice() {
  useTitle('Practice')
  const s = useStore(), t = today()
  const best = (id: string) => { const w = s.runs.filter(r => r.sim === id && r.won).map(r => r.burn); return w.length ? Math.min(...w) : undefined }
  const row = (path: string, part: string, e: { title: string; summary: string }, foot = ''): CardRow => ({ to: `/${path}`, k: artOf(part), t: e.title, s: e.summary, foot: s.done[path] ? 'Done' : foot })
  const kinds: [string, string, string, number, () => CardRow[]][] = [
    ['live', 'Live incidents', "The clock runs and the graphs move. One of them is today's page for everyone.", sims.length, () => []],
    ['outages', 'Real outages', "What happened, minute by minute, from the companies' own reports. Decide before you see what they did.", Object.keys(idx.replays).length, () => byPart(idx.replays).map(([i, e]) => row(`replays/${i}`, e.part, e, `${e.minutes} min`))],
    ['decisions', 'Decisions', 'One situation, several reasonable answers.', Object.keys(idx.incidents).length, () => byPart(idx.incidents).map(([i, e]) => row(`incidents/${i}`, e.part, e, `${e.minutes} min`))],
    ['labs', 'Labs', 'Models you can push until they break.', labs.length, () => labs.map(l => row(`labs/${l.id}`, l.part, l))],
    ['drills', 'Number drills', 'Fresh numbers every round, until estimating is a reflex.', drills.length, () => drills.map(d => row(`drills/${d.id}`, d.part, d))],
    ['stories', 'Stories', 'One idea at a time, with the system moving beside it.', Object.keys(idx.stories).length, () => byPart(idx.stories).map(([i, e]) => row(`stories/${i}`, e.part, e, `${e.minutes} min`))],
    ['capstones', 'Capstones', 'Projects that pull several parts together. Build, then score yourself.', Object.keys(idx.capstones).length, () => Object.entries(idx.capstones).sort((a, b) => a[1].order - b[1].order).map(([i, e]) => ({ to: `/capstones/${i}`, k: 'flag', t: e.title, s: e.summary, foot: s.done[`capstones/${i}`] ? 'Done' : e.time }))],
    ['blueprints', 'Blueprints', 'Whole systems, grown one stage at a time.', Object.keys(idx.blueprints).length, () => byPart(idx.blueprints).map(([i, e]) => ({ to: `/blueprints/${i}`, k: artOf(e.part), t: e.title, s: e.summary, foot: `${e.steps} stages` }))],
  ]
  const [q, setQ] = useSearchParams(), k = kinds.find(x => x[0] === q.get('kind')) ?? kinds[0]
  return <>
    <Open title="Practice" art="monitor" action={<div><Link className="btn go" to="/incident">Take today's page</Link></div>}><p>Make the call before you read the answer. Getting it wrong here costs nothing.</p></Open>
    <div className="in band stack g28">
      <div className="seg tabs" role="group" aria-label="Kind of practice">{kinds.map(x => <button key={x[0]} aria-pressed={x === k} onClick={() => setQ({ kind: x[0] }, { replace: true, preventScrollReset: true })}>{x[1]}<small>{x[3]}</small></button>)}</div>
      <div className="stack g8"><h2>{k[1]}</h2><p className="quiet">{k[2]}</p></div>
      {k[0] === 'live' ? <ul className="cards">{sims.map(x => { const b = best(x.id); return <li key={x.id}><Link className="card night" to={`/incident/${x.id}`}><Trace sim={x} w={320} h={96} /><span><b>{x.title}</b><span className="quiet">{x.summary}</span></span><span className="foot popc">{b !== undefined ? `Best: ${b}% of budget` : x.id === t.id ? "Today's page" : 'Not played'}</span></Link></li> })}</ul> : <Cards rows={k[4]()} />}
    </div>
  </>
}
export function Live() {
  const { id } = useParams(), sim = id ? simById(id) : today(), picked = (useLocation().state as { picked?: number } | null)?.picked
  useTitle(sim?.title)
  if (!sim) return <NotFound />
  return <div className="night"><div className="in band stack gl" style={{ paddingTop: 'clamp(16px,2vw,28px)' }}><Head title={sim.title} back={id ? <Link to="/practice">Live incidents</Link> : "Today's page"}><p>{sim.brief}</p></Head><Player key={sim.id} sim={sim} picked={picked} /></div></div>
}
