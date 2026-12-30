import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import tiffin from '../../content/blueprints/tiffin.yaml'
import { idx, nextLesson, partOf, progress } from '../data.ts'
import { useTitle } from '../hooks.ts'
import { frames } from '../scene/geometry.ts'
import { SceneView } from '../scene/Scene.tsx'
import { today } from '../sims/index.ts'
import { budget, due, set, useStore } from '../store.ts'
import type { BlueprintFile, SceneNode } from '../types.ts'
import { Html, Seg } from '../ui.tsx'

const bp = tiffin as BlueprintFile
/** The three sizes shown on the front page, out of all the blueprint's stages. */
const SHOW = bp.stages.map((s, i) => [i, s.users] as [number, string]).filter(([, u]) => ['100 users', '10,000 users', '1,000,000 users'].includes(u))

export function Home() {
  useTitle()
  const s = useStore(), all = useMemo(() => frames(bp.scene, bp.stages), []), at = SHOW.some(([i]) => i === s.stage) ? s.stage : SHOW[1][0]
  const scene = all[at], stage = bp.stages[at], fresh = !Object.keys(s.done).length && !s.runs.length
  const dim = (_: string, n: SceneNode) => { const p = n.part && partOf(n.part); return !!p && !progress(p, s.done).learned }
  const [sel, setSel] = useState<string>()
  const ids = Object.keys(scene.nodes), pick = sel && scene.nodes[sel] ? sel : ids.find(i => scene.nodes[i].about && dim(i, scene.nodes[i])) ?? ids[1]
  const n = scene.nodes[pick], part = n.part ? partOf(n.part) : undefined, pr = part && progress(part, s.done)
  const sim = today(), next = nextLesson(s.done), L = next ? idx.lessons[next] : undefined, b = budget(s), wk = b.weeks[3].n, d = due(s).length
  const played = s.runs.some(r => r.sim === sim.id && new Date(r.t).toDateString() === new Date().toDateString())
  return <div className="in">
    <div className="stack g28" style={{ paddingBlock: 'clamp(20px,3vw,40px) clamp(36px,5vw,64px)' }}>
      <div className="top"><div className="stack"><h1>Tiffin is yours to run</h1><p className="quiet">{fresh ? 'Learn advanced DevOps by running a lunch delivery app, from its first server to a million users. Each part lights up as you learn to run it.' : 'A lunch delivery app, busiest at 1 p.m. Each part lights up as you learn to run it.'}</p></div>
        <Seg label="How many people use Tiffin each day" value={at} options={SHOW} onPick={v => { set({ stage: v }); setSel(undefined) }} /></div>
      <div className="view"><SceneView scene={scene} selected={pick} onSelect={setSel} dim={dim} label={`Tiffin's system at ${stage.users}`} />
        <div className="stack" aria-live="polite" style={{ minHeight: 190, alignContent: 'center' }}><h2>{n.n}</h2>{n.about && <Html html={n.about} className="quiet" />}
          {part && pr && <p className="small"><Link to={`/course/${part.id}`}>{part.title}</Link><span className="quiet">{pr.learned ? ', learned' : pr.of ? `, ${pr.n} of ${pr.of} lessons` : ', being written'}</span></p>}</div></div>
      <dl className="facts">{[['Costs about', stage.cost], ['Who gets paged', stage.page], ['What you leave out', stage.skip]].map(([a, x]) => <div key={a}><dt>{a}</dt><dd>{x}</dd></div>)}</dl>
    </div>
    <div className="next">
      <div><div className="stack g8"><h2>{sim.title}</h2><p className="quiet">Today's page{played ? ', played. Come back tomorrow for the next one, or beat your run' : `. ${sim.summary} About three minutes`}.</p></div><Link className="btn go pop" to="/incident">{played ? 'Play again' : 'Take the page'}</Link></div>
      {L && next && <div><div className="stack g8"><h2>{L.title}</h2><p className="quiet">{fresh ? 'Start here' : 'Next lesson'}: {partOf(next.split('/')[0])?.title}, {L.minutes} minutes.</p></div><Link className="btn go" to={`/learn/${next}`}>{fresh ? 'Start' : 'Continue'}</Link></div>}
      {!fresh && <div><p>{d > 0 ? `${d} ${d === 1 ? 'question is' : 'questions are'} starting to fade. ` : ''}{wk >= s.target ? `Target met this week: ${wk} of ${s.target} days.` : `${wk} of ${s.target} days this week. ${b.spent ? 'A short review counts.' : `You can still miss ${b.left} this month.`}`}</p><Link to={d > 0 ? '/review' : '/record'}>{d > 0 ? 'Review them' : 'See your record'}</Link></div>}
    </div>
  </div>
}
