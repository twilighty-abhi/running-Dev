import { Link, useParams } from 'react-router-dom'
import { partOf } from '../data.ts'
import { BigEnough, TwelveWeeks } from '../games/Calls.tsx'
import { gameById, games, gameToday, sets } from '../games/catalog.ts'
import { SameNetwork, ShipOrStop } from '../games/Clock.tsx'
import { ColdCase, FindTheChange, FitThemIn } from '../games/Puzzles.tsx'
import { BadLine, FourByFour, InWhatOrder, Longer, PageOrSleep, WeakLink } from '../games/Rounds.tsx'
import { Rush } from '../games/Rush.tsx'
import { useTitle } from '../hooks.ts'
import { Glyph } from '../scene/Scene.tsx'
import { sims, today } from '../sims/index.ts'
import { useStore } from '../store.ts'
import { Head, Open } from '../ui.tsx'
import { NotFound } from '../App.tsx'

const views: Record<string, () => React.ReactNode> = { 'rush-hour': () => <Rush />, 'bad-line': BadLine, 'four-by-four': FourByFour, 'page-or-sleep': PageOrSleep, 'weak-link': WeakLink, 'in-what-order': InWhatOrder, 'longer-or-shorter': Longer,
  'ship-or-stop': ShipOrStop, 'cold-case': ColdCase, 'twelve-weeks': TwelveWeeks, 'fit-them-in': FitThemIn, 'same-network': SameNetwork, 'find-the-change': FindTheChange, 'big-enough': BigEnough }
export function Games() {
  useTitle('Games')
  const s = useStore(), t = gameToday(), sim = today()
  return <>
    <Open title="Games" art="gate" action={<div className="row"><Link className="btn go" to={`/games/${t.id}`}>Play {t.title}</Link><span>{Object.keys(s.games).length} of {games.length} tried</span></div>}><p>One to four minutes each. They look like fun and they are, but each one trains something you will need on a bad day.</p></Open>
    <div className="in band stack gx">{sets.map(([id, t, about], k) => <section key={id} className="stack g20"><div className="stack g8"><h2>{t}</h2><p className="quiet">{about}</p></div>
      <ul className="arcade">{games.filter(g => g.set === id).map((g, i) => <li key={g.id}><Link className={`door g${(i + [0, 3, 1][k]) % 7}`} to={`/games/${g.id}`}><span><h3>{g.title}</h3><span>{g.summary}</span><span className="num">{s.games[g.id] ? `Best: ${s.games[g.id].best} ${g.unit}` : `${g.mins} min`}</span></span><Glyph k={g.k} size={130} /></Link></li>)}
        {id === 'call' && <li><Link className="door night" to="/practice"><span><h3>Live incidents</h3><span>{sims.length} outages that run in real time. Today: {sim.title.charAt(0).toLowerCase() + sim.title.slice(1)}.</span><span className="num popc">About three minutes each</span></span><Glyph k="monitor" size={130} /></Link></li>}</ul></section>)}</div>
  </>
}
export function GamePage() {
  const { id = '' } = useParams(), g = gameById(id), V = views[id]
  useTitle(g?.title)
  if (!g || !V) return <NotFound />
  const p = partOf(g.part)
  return <div className={`in band stack g28 play-${id}`} style={{ paddingTop: 'clamp(16px,2vw,28px)' }}><Head title={g.title} back={<Link to="/games">Games</Link>}><p>{g.how}</p></Head><div className="arena" key={id}><V /></div>{p && <p className="small quiet">Want the ideas behind it? They are in <Link to={`/course/${p.id}`}>{p.title}</Link>.</p>}</div>
}
