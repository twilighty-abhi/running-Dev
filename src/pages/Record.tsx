import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { load, idx, parts, progress } from '../data.ts'
import { games } from '../games/catalog.ts'
import { useTitle } from '../hooks.ts'
import { badges, level } from '../rank.ts'
import { Glyph } from '../scene/Scene.tsx'
import { budget, calibration, due, exportState, importState, reset, set, useStore } from '../store.ts'
import type { LessonFile, Question } from '../types.ts'
import { Ask, Bar, CopyButton, Head, Loading, Open, Seg } from '../ui.tsx'

export function Record() {
  useTitle('Your record')
  const s = useStore(), b = budget(s), c = calibration(s), d = due(s), top = c[2], file = useRef<HTMLInputElement>(null), [msg, setMsg] = useState(''), [sure, setSure] = useState(false)
  const names = ['3 weeks ago', '2 weeks ago', 'Last week', 'This week'], logText = s.log.map(l => `${new Date(l.t).toLocaleDateString('en-CA')}  ${l.x}`).join('\n')
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportState()], { type: 'application/json' })); a.download = 'running-dev-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
  const read = (f?: File) => f?.text().then(t => { importState(t); setMsg('Progress restored.') }).catch(e => setMsg(e instanceof SyntaxError ? 'That file is not readable as a progress file.' : e.message))
  const lv = level(s)
  return <><Open title={lv.name} back="Your record" art={lv.i > 3 ? 'gate' : lv.i > 1 ? 'monitor' : 'phone'} action={<div className="stack g8" style={{ maxWidth: 460 }}><Bar n={lv.share} of={1} label={lv.next ? `${lv.n} of ${lv.next[0]} points to the next level` : 'Highest level'} /><p>{lv.next ? `${lv.next[0] - lv.n} more to become ${lv.next[1].replace(/^./, c => c.toLowerCase())}.` : 'There is nothing above this.'}</p></div>}><p>Lessons and practice each count one. A recovered incident counts two. Nothing you earn is ever taken away.</p></Open>
  <div className="in band stack gx">
    <div className="stack g20"><h2>Badges</h2><ul className="badges">{badges.map(x => { const on = x.got(s); return <li key={x.id} className={on ? 'on' : ''}><Glyph k={x.k} size={84} /><b>{x.name}</b><span className="small">{on ? 'Earned' : x.how}</span></li> })}</ul></div>
    {Object.keys(s.games).length > 0 && <div className="stack g20"><h2>Best scores</h2><ul className="list cols">{games.filter(g => s.games[g.id]).map(g => <li key={g.id}><Link className="item" to={`/games/${g.id}`}><b>{g.title}</b><span>{s.games[g.id].best} {g.unit}</span></Link></li>)}</ul></div>}
    <div className="two" style={{ alignItems: 'end' }}><div className="stack g20"><h2>Your week</h2><p className="quiet">You set the target. A missed day spends some of your budget, the way downtime spends an error budget. Nothing resets to zero.</p><div className="stack g8"><span className="quiet small">Days a week</span><Seg label="Days a week" value={s.target} options={[1, 2, 3, 4, 5].map(n => [n, String(n)])} onPick={n => set({ target: n })} /></div></div>
      <div className="stack g20"><h3>{b.spent ? 'Budget spent. A five-minute review is enough to count today.' : `You can miss ${b.left} more ${b.left === 1 ? 'day' : 'days'} this month and stay on target.`}</h3><div className="weeks">{b.weeks.map((w, i) => <div key={i} role="img" aria-label={`${names[i]}: ${w.n} of ${s.target} days`}>{Array.from({ length: s.target }, (_, k) => <span key={k} className={k < w.n ? (i === 3 ? 'now' : 'hit') : i < 3 && w.started ? 'miss' : ''} />)}{names[i]}</div>)}</div></div></div>
    <div className="two"><div className="stack g20"><h2>Sure, or right?</h2><p className="quiet">Every prediction asks how sure you are. The bar is how often you were right. The mark is what you claimed.</p><div className="cal">{c.map(x => <div key={x.conf}><span>Said {x.conf}%</span><span className="track" role="img" aria-label={`Right ${x.right} of ${x.n}`}><i style={{ width: `${x.n ? (x.right / x.n) * 100 : 0}%` }} /><u style={{ left: `${x.conf}%` }} /></span><span className="num">{x.n ? `${x.right} of ${x.n}` : 'none'}</span></div>)}</div>
      {top.n >= 5 && <p>{top.right / top.n < 0.85 ? `When you feel certain, you are right ${Math.round((top.right / top.n) * 100)}% of the time. Check one more graph before you act.` : 'When you feel certain, you usually are right.'}</p>}</div>
      <div className="stack g20"><h2>Starting to fade</h2><p className="quiet">{d.length ? `${d.length} ${d.length === 1 ? 'question is' : 'questions are'} due. Answering now is what makes them stick.` : Object.keys(s.cards).length ? 'Nothing is due. Questions come back just before you would forget them.' : 'Questions you answer in lessons come back here just before you would forget them.'}</p>{d.length > 0 && <div><Link className="btn go pop" to="/review">Review {Math.min(10, d.length)}</Link></div>}</div></div>
    <div className="stack g20"><h2>The course</h2><ul className="list cols">{parts.map(p => { const g = progress(p, s.done); return <li key={p.id}><Link className="item" style={{ padding: '12px 0' }} to={`/course/${p.id}`}><span className={g.n ? '' : 'quiet'}>{p.title}</span><span className={g.n ? 'popc' : ''}>{g.of ? (g.n === g.of ? 'Done' : g.n ? `${g.n} of ${g.of}` : '') : 'Being written'}</span></Link></li> })}</ul></div>
    <div className="stack g20"><h2>Learning log</h2>{s.log.length ? <pre className="plain" tabIndex={0} style={{ maxHeight: 340 }}>{logText}</pre> : <p className="quiet">Finished lessons and incidents show up here, ready to paste into your own notes.</p>}
      <div className="row">{s.log.length > 0 && <CopyButton text={logText}>Copy log</CopyButton>}<button onClick={save}>Download progress</button><button onClick={() => file.current?.click()}>Restore progress</button><input ref={file} type="file" accept="application/json" hidden onChange={e => { read(e.target.files?.[0]); e.target.value = '' }} /><button aria-pressed={!!s.calm} onClick={() => set({ calm: !s.calm })}>{s.calm ? 'Turn motion on' : 'Reduce motion'}</button>{sure ? <><button onClick={() => { reset(); setSure(false); setMsg('Everything is cleared.') }}>Yes, delete everything</button><button onClick={() => setSure(false)}>Keep it</button></> : <button onClick={() => setSure(true)}>Clear progress</button>}</div><p role="status">{msg}</p><p className="small quiet">Progress lives only in this browser. Download it to move to another one.</p></div>
  </div></>
}
export function Review() {
  useTitle('Review')
  const s = useStore(), [ids] = useState(() => due(s).slice(0, 10)), [qs, setQs] = useState<{ id: string; q: Question; from: string; to: string }[]>(), [at, setAt] = useState(0), [ok, setOk] = useState<boolean[]>([])
  useEffect(() => { Promise.all(ids.map(async id => {
    const [path, n] = id.split('#'), l = load.lesson(path); if (!l || !idx.lessons[path]) return
    const f = ((await l()) as { default: LessonFile }).default, seg = n.startsWith('p') ? f.segs[+n.slice(1)] : undefined, q = seg?.t === 'predict' ? seg.data : f.meta.check[+n]
    return q && { id, q, from: f.meta.title, to: `/learn/${path}` }
  })).then(a => setQs(a.filter(x => !!x))) }, [ids])
  if (!qs) return <Loading />
  const c = qs[at]
  return <div className="in band stack gl"><Head title="Review" back={<Link to="/record">Your record</Link>}><p>{qs.length ? 'Skills you showed a while ago.' : 'Nothing is due right now.'}</p></Head>
    {c ? <div className="stack g20" style={{ maxWidth: 720 }}><Ask key={c.id} id={c.id} q={c.q} onDone={r => setOk([...ok, r])} /><div className="row">{ok.length > at && <button className="go pop" onClick={() => setAt(at + 1)}>{at === qs.length - 1 ? 'Finish' : 'Next'}</button>}<span className="small quiet">{at + 1} of {qs.length}, from <Link to={c.to}>{c.from}</Link></span></div></div>
      : qs.length ? <div className="stack g20"><span className="big">{ok.filter(Boolean).length} of {qs.length}</span><p className="quiet">The ones you missed come back tomorrow.</p><div><Link className="btn go" to="/">Back to the start</Link></div></div> : <div><Link className="btn go" to="/course">Learn something new</Link></div>}</div>
}
