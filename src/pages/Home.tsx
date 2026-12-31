import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import tiffin from '../../content/blueprints/tiffin.yaml'
import { allLessons, idx, lessonsOf, nextLesson, partOf, parts, progress } from '../data.ts'
import { games, gameById, gameToday } from '../games/catalog.ts'
import { useTitle } from '../hooks.ts'
import { labs } from '../labs/catalog.ts'
import { artOf, legs } from '../look.ts'
import { level } from '../rank.ts'
import { frames } from '../scene/geometry.ts'
import { Glyph, SceneView } from '../scene/Scene.tsx'
import { simById, sims, today } from '../sims/index.ts'
import type { Sim } from '../sims/types.ts'
import { Trace } from '../sims/Trace.tsx'
import { HEADLINE, lead, NEEDS, REPO } from '../site.ts'
import { budget, due, playedToday, set, useStore } from '../store.ts'
import type { BlueprintFile, SceneNode } from '../types.ts'
import { Html, Seg, Tick } from '../ui.tsx'

const bp = tiffin as BlueprintFile
/** The three sizes shown on the front page, out of all the blueprint's stages. */
const SHOW = bp.stages.map((s, i) => [i, s.users] as [number, string]).filter(([, u]) => ['100 users', '10,000 users', '1,000,000 users'].includes(u))
const short: Record<string, string> = { '100 users': '100', '10,000 users': '10,000', '1,000,000 users': 'A million' }

const all = allLessons.map(i => idx.lessons[i]), minutes = all.reduce((a, l) => a + l.minutes, 0), hours = Math.round(minutes / 60)
const recaps = all.filter(l => l.level === 'recap').length, hard = all.filter(l => ['diagnose', 'design', 'expert'].includes(l.level)).length
const outages = Object.keys(idx.replays).length
/** The lesson that the page takes apart to show how all of them work. */
const SAMPLE = 'safe-delivery/canary-size'

export function Home() {
  useTitle()
  const s = useStore(), fresh = !Object.keys(s.done).length && !s.runs.length
  return <div className="home">{fresh
    ? <><Pitch /><Fit /><Syllabus /><Method /><Grow /><Practise /><Shift /><Answers /></>
    : <><Resume /><Shift /><Syllabus /><Practise /><Grow /></>}</div>
}

/** First visit: what this is, who it is for, what is in it, and what to do next. */
function Pitch() {
  const counts: [number, string][] = [[allLessons.length, `lessons, about ${hours} hours`], [sims.length, 'live incidents'], [outages, 'real outages, step by step'], [labs.length, 'labs'], [games.length, 'quick games']]
  return <section className="sun"><div className="in hero">
    <div className="pitch">
      <div className="stack g28"><h1>{HEADLINE}</h1>
        <p>{lead(allLessons.length, sims.length)}</p>
        <div className="row"><Link className="btn go" to={`/learn/${allLessons[0]}`}>Start lesson 1</Link><Link className="btn" to="/course">See all {parts.length} parts</Link></div>
        <p className="small"><b>Free and <a href={REPO}>open source</a>. No sign-up.</b> {NEEDS}</p></div>
      <Case sim={simById('retry-storm')!} label="Try one: a live incident" />
    </div>
    <dl className="counts">{counts.map(([n, t]) => <div key={t}><dt>{t}</dt><dd>{n}</dd></div>)}</dl>
  </div></section>
}
/** Later visits: the next lesson, and today's incident. */
function Resume() {
  const s = useStore(), next = nextLesson(s.done), L = next ? idx.lessons[next] : undefined, p = next ? partOf(next.split('/')[0]) : undefined, lv = level(s), n = allLessons.filter(i => s.done[`learn/${i}`]).length
  return <section className="sun"><div className="in hero"><div className="pitch">
    <div className="stack g28"><h1>{L ? 'Pick up where you left off' : 'You have read every lesson'}</h1>
      {L && p ? <div className="stack g8"><p className="up"><b>{L.title}</b></p><p>{p.title}, {L.minutes} minutes</p></div> : <p>The incidents, games and capstones are still there, and a new incident is picked every day.</p>}
      <div className="row">{next && <Link className="btn go" to={`/learn/${next}`}>Continue the course</Link>}<Link className="btn" to="/record">Your record</Link></div>
      <p className="small">{n} of {allLessons.length} lessons done. Your level: {lv.name}.</p></div>
    <Case sim={today()} label="Today's incident" />
  </div></div></section>
}
/** An incident as it looks when the page reaches you. Choosing a cause opens it with that cause picked. */
function Case({ sim, label }: { sim: Sim; label: string }) {
  const to = `/incident/${sim.id}`
  return <div className="night case"><div className="stack g8"><p className="small popc">{label}</p><h2>{sim.title}</h2><p className="quiet">{sim.summary}</p></div>
    <div className="stack g8"><Trace sim={sim} h={140} />
      <ul className="key small quiet">{sim.lines.map(l => <li key={l.label}><svg width="24" height="10" aria-hidden="true"><path d="M0 5H24" stroke={l.kind === 'main' ? 'var(--ink)' : l.kind === 'bad' ? 'var(--red)' : 'var(--ink2)'} strokeWidth="3" strokeDasharray={l.kind === 'want' ? '3 5' : ''} /></svg> {l.label}</li>)}</ul></div>
    <div className="stack"><h3>{sim.ask}</h3><ul className="causes">{sim.causes.map((c, i) => <li key={c}><Link to={to} state={{ picked: i }}>{c}</Link></li>)}</ul></div>
  </div>
}

function Fit() {
  return <section className="in band"><div className="two fit">
    <div className="stack g20"><h2>This is for you if</h2><ul>
      <li>You already ship software, and you run it or are about to.</li>
      <li>You want to know what is right at your size, not at Google's.</li>
      <li>You get paged, or design things that page other people.</li>
      <li>You can use the tools and want the reasons. Only {recaps} of the {allLessons.length} lessons are recaps, and {hard} are about diagnosis, design or expert calls.</li></ul></div>
    <div className="stack g20"><h2>Look elsewhere if</h2><ul className="quiet">
      <li>You need first steps in Linux, Git or Docker.</li>
      <li>You are preparing for a certificate.</li>
      <li>You want a click-by-click tutorial for one tool.</li></ul></div>
  </div></section>
}

function Syllabus() {
  const { done } = useStore(), from = legs.map(l => parts.findIndex(p => p.id === l.from))
  return <section className="tint"><div className="in band stack gl"><div className="top"><div className="stack g8"><h2>What you will learn</h2><p className="quiet">{parts.length} parts. Take them in order, or start where it hurts.</p></div><Link className="btn" to="/course">Open the full course</Link></div>
    <div className="syllabus">{legs.map((l, i) => <div key={l.from} className="leg"><div className="stack g8"><h3>{l.title}</h3><p className="quiet">{l.about}</p></div>
      <ul>{parts.slice(from[i], from[i + 1]).map(p => { const g = progress(p, done); return <li key={p.id}><Link to={`/course/${p.id}`}><Glyph k={artOf(p.id)} size={64} /><span><b>{p.title}</b><span className="quiet">{p.topics}</span><span className="small num">{g.n ? `${g.n} of ${g.of} lessons done` : `${lessonsOf(p).length} lessons`}</span></span></Link></li> })}</ul></div>)}</div>
  </div></section>
}

/** One real lesson, taken apart. The words are the lesson's own. */
function Method() {
  const steps: [string, ReactNode][] = [
    ['You decide before you read', <><p>Your app has 10,000 daily users. A new release fails 1 request in 200, and you give the canary 1% of peak traffic. How long until it has produced ten failures?</p><p className="quiet">A minute, ten minutes, an hour or a day? You commit, and only then see why.</p></>],
    ['You see the arithmetic', <><p>Peak is about 58 requests a second, so the canary gets 35 a minute. It shows one failure every six minutes.</p><p className="quiet">Ten failures take close to an hour. A green dashboard after ten minutes means almost nothing.</p></>],
    ['You leave with an answer for your size', <><p><b>Small:</b> skip the canary and keep the rollback one command away.</p><p><b>Medium:</b> send half the traffic to the new server for five minutes.</p><p><b>Large:</b> now 1% means something. Compare it with a fresh copy of the old version.</p></>],
  ]
  return <section className="in band stack gl"><div className="top"><div className="stack g8"><h2>How a lesson works</h2><p className="quiet">Each one takes about {Math.round(minutes / all.length)} minutes and names its sources. This is “{idx.lessons[SAMPLE].title}”.</p></div><Link className="btn" to={`/learn/${SAMPLE}`}>Read this lesson</Link></div>
    <ol className="steps">{steps.map(([t, x]) => <li key={t}><h3>{t}</h3>{x}</li>)}</ol></section>
}

/** The same app at three sizes. Learned parts carry a flag. */
function Grow() {
  const s = useStore(), all = useMemo(() => frames(bp.scene, bp.stages), []), at = SHOW.some(([i]) => i === s.stage) ? s.stage : SHOW[1][0], [sel, setSel] = useState<string>()
  const scene = all[at], stage = bp.stages[at], done = (_: string, n: SceneNode) => { const p = n.part && partOf(n.part); return !!p && progress(p, s.done).learned }
  const ids = Object.keys(scene.nodes), pick = sel && scene.nodes[sel] ? sel : ids.find(i => scene.nodes[i].about && scene.nodes[i].part) ?? ids[0], n = scene.nodes[pick], part = n.part ? partOf(n.part) : undefined
  return <section className="in band stack g28" style={{ paddingTop: 0 }}><div className="top"><div className="stack g8"><h2>One system, from 100 users to a million</h2><p className="quiet">Tiffin, a fictional lunch delivery app, is the example that runs through the course. Pick a size, then click a box to see why it is there.</p></div>
    <Seg label="How many people use Tiffin each day" value={at} options={SHOW.map(([i, u]) => [i, short[u]])} onPick={v => { set({ stage: v }); setSel(undefined) }} /></div>
    <div className="view"><SceneView scene={scene} selected={pick} onSelect={setSel} done={done} label={`Tiffin's system at ${stage.users}`} />
      <div className="stack g20"><div className="stack g8" aria-live="polite" style={{ minHeight: 170 }}><h3 className="up">{n.n}</h3>{n.about && <Html html={n.about} />}{part && <p><Link to={`/course/${part.id}`}>Learn it in {part.title}</Link></p>}</div>
        <dl className="facts">{[['Costs about', stage.cost], ['Who gets paged', stage.page], ['What you leave out', stage.skip]].map(([a, x]) => <div key={a}><dt>{a}</dt><dd>{x}</dd></div>)}</dl></div></div>
  </section>
}

function Practise() {
  return <section className="in band stack g28" style={{ paddingTop: 0 }}><div className="stack g8"><h2>Practise on systems that are already broken</h2><p className="quiet">Everything runs in the browser. You do not need the lessons first.</p></div>
    <div className="doors">{([['a', '/practice', 'monitor', `${sims.length} live incidents`, 'The clock runs and the graphs move while you decide.'], ['b', '/practice?kind=outages', 'box', `${outages} real outages`, 'Decide at each step, then see what the company did.'], ['c', '/practice?kind=labs', 'model', `${labs.length} labs`, 'Push a system until it breaks, and find out why.'], ['d', '/games', 'phone', `${games.length} quick games`, 'Judge a canary, solve a cold case, run a lunch rush.']] as const).map(([c, to, k, t, x]) => <Link key={c} className={`door ${c}`} to={to}><Glyph k={k} size={150} /><span><h3>{t}</h3><span>{x}</span></span></Link>)}</div></section>
}

function Shift() {
  const s = useStore(), sim = today(), four = gameById('four-by-four')!, other = gameToday(), b = budget(s), wk = b.weeks[3].n, d = due(s).length, fresh = !Object.keys(s.done).length && !s.runs.length
  const shift: [string, string, string, boolean][] = [
    ['/incident', sim.title, 'Live incident, 3 minutes', s.runs.some(r => r.sim === sim.id && playedToday(r.t))],
    [`/games/${four.id}`, `${four.title}: today's puzzle`, `Word puzzle, ${four.mins} minutes`, playedToday(s.games[four.id]?.last)],
    [`/games/${other.id}`, other.title, `Quick game, ${other.mins} ${other.mins === 1 ? 'minute' : 'minutes'}`, playedToday(s.games[other.id]?.last)],
  ], left = shift.filter(x => !x[3]).length
  return <section className="night"><div className="in band shift">
    <div className="stack g8"><h2>{left ? 'Ten minutes of practice, new every day' : 'Done for today'}</h2><p className="quiet">{left ? 'One incident, one puzzle and one game. Everyone gets the same three, and they change at midnight.' : 'Three new ones arrive at midnight.'}</p>
      {!fresh && <p className="quiet">{wk >= s.target ? `Target met this week: ${wk} of ${s.target} days.` : `${wk} of ${s.target} days this week.`} {d > 0 && <Link to="/review">{d} {d === 1 ? 'question is' : 'questions are'} starting to fade</Link>}</p>}</div>
    <ul className="list">{shift.map(([to, t, k, on]) => <li key={to}><Link className="item tick" to={to}><Tick on={on} /><span><b>{t}</b><br /><span className="quiet small">{k}</span></span><span aria-hidden="true">{on ? 'Play again' : 'Play'}</span></Link></li>)}</ul>
  </div></section>
}

function Answers() {
  const rows: [string, ReactNode][] = [
    ['Is it really free?', <>Yes. The code and every lesson are on <a href={REPO}>GitHub</a> under the MIT licence. There is no account, no paid tier and no tracking. Your progress stays in this browser.</>],
    ['How long does it take?', <>About {hours} hours to read everything. Most people should not: each lesson opens with a question, so you find out quickly whether you need it.</>],
    ['Do I need a cluster or a cloud account?', <>No. The site needs only a browser. When you want real machines, the <Link to="/course/home-lab">home lab part</Link> starts with the laptop you have, and <a href={`${REPO}/tree/main/companion`}>rundev</a> breaks a real cluster on it for you to repair.</>],
    ['Who wrote it, and can I trust it?', <>It is made by Abhiram N J. Most of the text was written with AI agents and checked against the sources listed on each page. No outside expert has reviewed every page yet, so follow the sources, and report what is wrong. <Link to="/about">How it is made</Link></>],
  ]
  return <><section className="in band two answers"><h2>Fair questions</h2><dl>{rows.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl></section>
    <section className="sun"><div className="in band top"><div className="stack g8"><h2>{idx.lessons[allLessons[0]].title}</h2><p>That is lesson 1. It takes {idx.lessons[allLessons[0]].minutes} minutes.</p></div><Link className="btn go" to={`/learn/${allLessons[0]}`}>Start lesson 1</Link></div></section></>
}
