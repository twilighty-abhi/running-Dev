import { Link, useParams } from 'react-router-dom'
import { partOf } from '../data.ts'
import { gameById, games, gameToday } from '../games/catalog.ts'
import { BadLine, FourByFour, InWhatOrder, Longer, PageOrSleep, WeakLink } from '../games/Rounds.tsx'
import { Rush } from '../games/Rush.tsx'
import { useTitle } from '../hooks.ts'
import { Glyph } from '../scene/Scene.tsx'
import { sims, today } from '../sims/index.ts'
import { useStore } from '../store.ts'
import { Head, Open } from '../ui.tsx'
import { NotFound } from '../App.tsx'

const views: Record<string, () => React.ReactNode> = { 'rush-hour': () => <Rush />, 'bad-line': BadLine, 'four-by-four': FourByFour, 'page-or-sleep': PageOrSleep, 'weak-link': WeakLink, 'in-what-order': InWhatOrder, 'longer-or-shorter': Longer }
export function Games() {
  useTitle('Games')
  const s = useStore(), t = gameToday(), sim = today()
  return <>
    <Open title="Games" art="gate" action={<div className="row"><Link className="btn go" to={`/games/${t.id}`}>Play {t.title}</Link><span>{Object.keys(s.games).length} of {games.length} tried</span></div>}><p>A minute or three each. They look like fun and they are, but each one trains something you will need on a bad day.</p></Open>
    <div className="in band"><ul className="arcade">{games.map((g, i) => <li key={g.id} className={i ? '' : 'first'}><Link className={`door g${i}`} to={`/games/${g.id}`}><span><h2>{g.title}</h2><span>{g.summary}</span><span className="num">{s.games[g.id] ? `Best: ${s.games[g.id].best} ${g.unit}` : `${g.mins} min`}</span></span><Glyph k={g.k} size={i ? 130 : 210} /></Link></li>)}
      <li className="last"><Link className="door night" to="/practice"><span><h2>Live incidents</h2><span>{sims.length} outages that run in real time. Today: {sim.title.charAt(0).toLowerCase() + sim.title.slice(1)}.</span><span className="num popc">About three minutes each</span></span><Glyph k="monitor" size={130} /></Link></li></ul></div>
  </>
}
export function GamePage() {
  const { id = '' } = useParams(), g = gameById(id), V = views[id]
  useTitle(g?.title)
  if (!g || !V) return <NotFound />
  const p = partOf(g.part)
  return <div className={`in band stack g28 play-${id}`} style={{ paddingTop: 'clamp(16px,2vw,28px)' }}><Head title={g.title} back={<Link to="/games">Games</Link>}><p>{g.how}</p></Head><div className="arena" key={id}><V /></div>{p && <p className="small quiet">Want the ideas behind it? They are in <Link to={`/course/${p.id}`}>{p.title}</Link>.</p>}</div>
}
