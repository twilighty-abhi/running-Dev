import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { load } from '../data.ts'
import { useLoad, useTitle } from '../hooks.ts'
import { answer, finish } from '../store.ts'
import type { Beat, ReplayFile, Source } from '../types.ts'
import { Head, Html, Loading, Sources } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Replay() {
  const { id = '' } = useParams(), f = useLoad<ReplayFile>(load.replay(id), id)
  useTitle(f?.title)
  return f === null ? <NotFound /> : !f ? <Loading /> : <Body key={id} id={id} f={f} />
}
const Cite = ({ b, src }: { b: Beat; src: Source[] }) => b.sources?.length ? <p className="small quiet">Source: {b.sources.map((n, i) => <span key={n}>{i ? ', ' : ''}<a href={src[n - 1]?.url}>{src[n - 1]?.title}</a></span>)}</p> : null
function Body({ id, f }: { id: string; f: ReplayFile }) {
  const [at, setAt] = useState(0), [picked, setPicked] = useState<Record<number, number>>({}), [over, setOver] = useState(false), end = useRef<HTMLDivElement>(null)
  const last = at === f.steps.length - 1, open = f.steps[at].decide && picked[at] === undefined
  useEffect(() => { if (at) document.getElementById(`beat-${at}`)?.focus() }, [at])
  useEffect(() => { if (over) end.current?.focus() }, [over])
  const next = () => { if (last) { setOver(true); finish(`replays/${id}`, `real outage: ${f.title}`) } else setAt(at + 1) }
  return <div className="in band stack gl">
    <Head title={f.title} back={<><Link to="/practice">Real outages</Link>, {f.org}, {f.date}</>}><Html html={`<p>${f.summary}</p>`} /></Head>
    <ol className="list" style={{ listStyle: 'none' }}>{f.steps.slice(0, at + 1).map((b, i) => <li key={i} id={`beat-${i}`} tabIndex={-1} style={{ outline: 'none', padding: '22px 0' }}><div className="rows" style={{ border: 0 }}><div style={{ border: 0, padding: 0 }}><span className="num quiet">{b.t}</span><div className="stack"><h3>{b.title}</h3><Html html={b.text} className="stack" />
      {b.decide && <div className="stack" style={{ marginTop: 8 }}><p className="verdict"><Html inline html={b.decide.ask} /></p><div className="opts">{b.decide.options.map((o, k) => { const p = picked[i]; return <button key={k} disabled={p !== undefined} aria-pressed={p === k} className={p === undefined ? '' : o.right ? 'yes' : p === k ? 'no' : 'dim'} onClick={() => { setPicked({ ...picked, [i]: k }); answer(`replay/${id}#${i}`, 0, !!o.right) }}><Html inline html={o.text} /></button> })}</div>{picked[i] !== undefined && <p role="status"><Html inline html={b.decide.options[picked[i]].why} />{!b.decide.options[picked[i]].right && <> <Html inline html={b.decide.options.find(o => o.right)!.why} /></>}</p>}</div>}
      <Cite b={b} src={f.sources} /></div></div></div></li>)}</ol>
    {!over && <div className="row"><button className="go pop" disabled={!!open} onClick={next}>{last ? 'What it teaches' : 'What happened next'}</button><span className="small quiet">{open ? 'Decide first' : `${at + 1} of ${f.steps.length}`}</span></div>}
    {over && <div className="result stack gl" tabIndex={-1} ref={end}>
      <div className="report">{f.impact.slice(0, 3).map(x => <div key={x.what}><b>{x.n}</b><Html inline html={x.what} /></div>)}</div>
      <div className="two"><div className="stack"><h3>What set it off</h3><Html html={f.trigger} /><h3>Why it was that bad</h3><ul className="stack g8" style={{ paddingLeft: 20 }}>{f.causes.map((c, i) => <li key={i}><Html inline html={c} /></li>)}</ul></div>
        <div className="stack"><h3>What they changed</h3><Html html={f.changed ? `<p>${f.changed}</p>` : ''} /><h3>What it teaches</h3><Html html={f.lesson} /></div></div>
      <div className="stack"><h2>At your size</h2><dl className="rows">{([['Small', f.atYourSize.small], ['Medium', f.atYourSize.medium], ['Large', f.atYourSize.large]] as const).map(([a, h]) => <div key={a}><dt>{a}</dt><dd><Html inline html={h} /></dd></div>)}</dl></div>
      <div className="two"><Sources list={f.sources} verified={f.verified} />{f.unsure && <div className="stack g8 small"><h3>What is not certain</h3><Html html={`<p>${f.unsure}</p>`} className="quiet" /></div>}</div>
    </div>}
  </div>
}
