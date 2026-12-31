import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import tiffin from '../../content/blueprints/tiffin.yaml'
import { allLessons, idx, lessonsOf, nextLesson, partOf, parts, progress } from '../data.ts'
import { games, gameById, gameToday } from '../games/catalog.ts'
import { Rush } from '../games/Rush.tsx'
import { useTitle } from '../hooks.ts'
import { labs } from '../labs/catalog.ts'
import { artOf } from '../look.ts'
import { level } from '../rank.ts'
import { frames } from '../scene/geometry.ts'
import { Glyph, SceneView } from '../scene/Scene.tsx'
import { today } from '../sims/index.ts'
import { Trace } from '../sims/Trace.tsx'
import { budget, due, playedToday, set, useStore } from '../store.ts'
import type { BlueprintFile, SceneNode } from '../types.ts'
import { Html, Seg, Tick } from '../ui.tsx'

const bp = tiffin as BlueprintFile
/** The three sizes shown on the front page, out of all the blueprint's stages. */
const SHOW = bp.stages.map((s, i) => [i, s.users] as [number, string]).filter(([, u]) => ['100 users', '10,000 users', '1,000,000 users'].includes(u))
const short: Record<string, string> = { '100 users': '100', '10,000 users': '10,000', '1,000,000 users': 'A million' }

export function Home() {
  useTitle()
  const s = useStore(), fresh = !Object.keys(s.done).length && !s.runs.length, next = nextLesson(s.done), L = next ? idx.lessons[next] : undefined
  const sim = today(), four = gameById('four-by-four')!, other = gameToday(), lv = level(s), b = budget(s), wk = b.weeks[3].n, d = due(s).length
  const shift: [string, string, string, boolean][] = [
    ['/incident', sim.title, 'Live incident, 3 minutes', s.runs.some(r => r.sim === sim.id && playedToday(r.t))],
    [`/games/${four.id}`, `${four.title}: today's puzzle`, `Word puzzle, ${four.mins} minutes`, playedToday(s.games[four.id]?.last)],
    [`/games/${other.id}`, other.title, `Quick game, ${other.mins} ${other.mins === 1 ? 'minute' : 'minutes'}`, playedToday(s.games[other.id]?.last)],
  ], left = shift.filter(x => !x[3]).length
  return <div className="home">
    <section className="sun"><div className="in hero">
      <div className="pitch"><h1>Can you keep lunch running?</h1>
        <div className="stack g20"><p>{fresh ? 'Learn advanced DevOps by taking charge of Tiffin, a lunch delivery app. Play first. Read when you want to know why it broke.' : `You are ${/^[aeiou]/i.test(lv.name) ? 'an' : 'a'} ${lv.name.toLowerCase()} at Tiffin. ${L ? `Next up: ${L.title}.` : 'You have read every lesson.'}`}</p>
          <div className="row">{next && <Link className="btn go" to={`/learn/${next}`}>{fresh ? 'Start the first lesson' : 'Continue the course'}</Link>}<Link className="btn" to="/course">{fresh ? 'See the whole course' : `${allLessons.filter(i => s.done[`learn/${i}`]).length} of ${allLessons.length} done`}</Link></div></div></div>
      <Rush intro={fresh ? undefined : <><h2>Lunch is coming</h2><p className="quiet">A new city, a new crowd, and one server that will let you down. Beat your last run.</p></>} />
    </div></section>
    <section className="night"><div className="in band shift">
      <div className="stack g28"><div className="stack g8"><h2>{left ? "Today's shift" : 'Shift done. See you tomorrow'}</h2><p className="quiet">{left ? 'Three things, about ten minutes. Everyone gets the same ones, and they change at midnight.' : 'Three new ones arrive at midnight.'}</p></div>
        <ul className="list">{shift.map(([to, t, k, on]) => <li key={to}><Link className="item tick" to={to}><Tick on={on} /><span><b>{t}</b><br /><span className="quiet small">{k}</span></span><span aria-hidden="true">{on ? 'Play again' : 'Play'}</span></Link></li>)}</ul>
        {!fresh && <p className="quiet">{wk >= s.target ? `Target met this week: ${wk} of ${s.target} days.` : `${wk} of ${s.target} days this week.`} {d > 0 && <Link to="/review">{d} {d === 1 ? 'question is' : 'questions are'} starting to fade</Link>}</p>}</div>
      <Link className="case" to="/incident"><span className="stack g8"><b>{sim.title}</b><span className="quiet">{sim.summary}</span></span><Trace sim={sim} h={230} /><span className="row small quiet">{sim.lines.map(l => <span key={l.label}><svg width="24" height="10" aria-hidden="true"><path d="M0 5H24" stroke={l.kind === 'main' ? 'var(--ink)' : l.kind === 'bad' ? 'var(--red)' : 'var(--ink2)'} strokeWidth="3" strokeDasharray={l.kind === 'want' ? '3 5' : ''} /></svg> {l.label}</span>)}</span></Link>
    </div></section>
    <Grow />
    <section className="in band stack g28" style={{ paddingTop: 0 }}><div className="top"><div className="stack g8"><h2>{parts.length} parts, {allLessons.length} lessons</h2><p className="quiet">Each jar fills up as you learn. Start anywhere.</p></div><Link className="btn" to="/course">Open the course</Link></div>
      <ul className="shelf">{parts.map(p => { const g = progress(p, s.done), f = g.of ? g.n / g.of : 0; return <li key={p.id}><Link className={`jar ${f > 0.5 ? 'lit' : ''}`} to={`/course/${p.id}`}><i className="fill" style={{ height: `${f * 100}%` }} /><Glyph k={artOf(p.id)} size={92} /><b>{p.title}</b><span className="quiet small">{g.n ? `${g.n} of ${g.of}` : `${lessonsOf(p).length} lessons`}</span></Link></li> })}</ul></section>
    <section className="in band stack g28" style={{ paddingTop: 0 }}><h2>Learn it with your hands</h2>
      <div className="doors">{([['a', '/practice?kind=outages', 'box', `${Object.keys(idx.replays).length} real outages`, 'Decide, then see what they did.'], ['b', '/practice?kind=labs', 'model', `${labs.length} labs`, 'Push a system until it breaks.'], ['c', '/games', 'phone', `${games.length} games`, 'A minute or three each.'], ['d', '/practice?kind=decisions', 'gate', `${Object.keys(idx.incidents).length} decisions`, 'Good answers, and one best.']] as const).map(([c, to, k, t, x]) => <Link key={c} className={`door ${c}`} to={to}><Glyph k={k} size={170} /><span><h3>{t}</h3><span>{x}</span></span></Link>)}</div></section>
  </div>
}
/** The same app at three sizes. Learned parts carry a flag. */
function Grow() {
  const s = useStore(), all = useMemo(() => frames(bp.scene, bp.stages), []), at = SHOW.some(([i]) => i === s.stage) ? s.stage : SHOW[1][0], [sel, setSel] = useState<string>()
  const scene = all[at], stage = bp.stages[at], done = (_: string, n: SceneNode) => { const p = n.part && partOf(n.part); return !!p && progress(p, s.done).learned }
  const ids = Object.keys(scene.nodes), pick = sel && scene.nodes[sel] ? sel : ids.find(i => scene.nodes[i].about && scene.nodes[i].part) ?? ids[0], n = scene.nodes[pick], part = n.part ? partOf(n.part) : undefined
  return <section className="in band stack g28"><div className="top"><div className="stack g8"><h2>One app, from 100 users to a million</h2><p className="quiet">You grow it one honest reason at a time. Click a box to see why it is there.</p></div>
    <Seg label="How many people use Tiffin each day" value={at} options={SHOW.map(([i, u]) => [i, short[u]])} onPick={v => { set({ stage: v }); setSel(undefined) }} /></div>
    <div className="view"><SceneView scene={scene} selected={pick} onSelect={setSel} done={done} label={`Tiffin's system at ${stage.users}`} />
      <div className="stack g20"><div className="stack g8" aria-live="polite" style={{ minHeight: 170 }}><h3 className="up">{n.n}</h3>{n.about && <Html html={n.about} />}{part && <p><Link to={`/course/${part.id}`}>Learn it in {part.title}</Link></p>}</div>
        <dl className="facts">{[['Costs about', stage.cost], ['Who gets paged', stage.page], ['What you leave out', stage.skip]].map(([a, x]) => <div key={a}><dt>{a}</dt><dd>{x}</dd></div>)}</dl></div></div>
  </section>
}
