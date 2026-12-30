import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { load, partOf } from '../data.ts'
import { useLoad, useTitle } from '../hooks.ts'
import type { CheatFile, Model } from '../types.ts'
import { Head, Html, Loading } from '../ui.tsx'
import { NotFound } from '../App.tsx'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
function useHash(ready: boolean) {
  const { hash } = useLocation()
  useEffect(() => { if (ready && hash) { const el = document.getElementById(decodeURIComponent(hash.slice(1))); el?.scrollIntoView(); el?.focus({ preventScroll: true }) } }, [hash, ready])
}
export function Cheatsheet() {
  const { id = '' } = useParams(), f = useLoad<CheatFile>(load.cheatsheet(id), id), p = partOf(id)
  useTitle(f?.title)
  if (f === null) return <NotFound />
  if (!f) return <Loading />
  return <div className="paper"><div className="in band stack gl"><div className="row apart"><Head title={f.title} back={p && <Link to={`/course/${p.id}`}>{p.title}</Link>} /><button className="noprint" onClick={() => print()}>Print</button></div>
    <div style={{ columns: '420px 2', columnGap: 56 }}>{f.sections.map(s => <section key={s.title} className="stack" style={{ breakInside: 'avoid', paddingBottom: 34 }}><h3>{s.title}</h3>
      {s.numbers && <dl className="rows">{s.numbers.map(n => <div key={n.what} style={{ gridTemplateColumns: '120px minmax(0,1fr)', padding: '9px 0' }}><dt>{n.n}</dt><dd><Html inline html={n.what} /></dd></div>)}</dl>}
      {s.table && <div className="scroll"><table><thead><tr>{s.table.head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{s.table.cells.map((r, i) => <tr key={i}>{r.map((c, j) => j ? <td key={j} data-l={s.table!.head[j]}><Html inline html={c} /></td> : <th key={j} scope="row"><Html inline html={c} /></th>)}</tr>)}</tbody></table></div>}
      {s.items && <ul className="stack g8" style={{ paddingLeft: 20 }}>{s.items.map((x, i) => <li key={i}><Html inline html={x} /></li>)}</ul>}</section>)}</div></div></div>
}
export function Toolkit() {
  useTitle('Thinking toolkit')
  const m = useLoad<Model[]>(load.models, 'models'); useHash(!!m)
  if (!m) return <Loading />
  const groups = [...new Set(m.map(x => x.group))]
  return <div className="paper"><div className="in band stack gx"><Head title="Thinking toolkit"><p>The questions experienced engineers ask before they touch anything. Each one says when it misleads.</p></Head>
    {groups.map(g => <div key={g} className="stack g20"><h2>{g}</h2><div className="list" style={{ borderTop: '1px solid var(--line)' }}>{m.filter(x => x.group === g).map(x => <details key={x.id} id={x.id} tabIndex={-1} style={{ borderBottom: '1px solid var(--line)' }}><summary style={{ padding: '16px 0', cursor: 'pointer' }}><b style={{ fontSize: 18 }}>{x.name}</b><br /><Html inline className="quiet" html={x.oneLine} /></summary>
      <div className="prose" style={{ paddingBottom: 26, fontSize: 18 }}><Html html={x.idea} className="stack" /><h3>How to use it</h3><ol>{x.howTo.map((h, i) => <li key={i}><Html inline html={h} /></li>)}</ol><h3>For example</h3><Html html={x.example} className="stack" /><h3>Where it misleads</h3><ul>{x.pitfalls.map((h, i) => <li key={i}><Html inline html={h} /></li>)}</ul></div></details>)}</div></div>)}</div></div>
}
export function Glossary() {
  useTitle('Glossary')
  const g = useLoad<{ term: string; def: string; part: string }[]>(() => import('virtual:rd-glossary'), 'g'), [q, setQ] = useState(''); useHash(!!g)
  if (!g) return <Loading />
  const w = q.toLowerCase().trim(), hits = g.filter(t => !w || t.term.toLowerCase().includes(w) || t.def.toLowerCase().includes(w))
  return <div className="paper"><div className="in band stack gl"><Head title="Glossary"><p>{g.length} terms, in plain words.</p></Head><input type="search" aria-label="Filter terms" placeholder="Filter terms" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 420 }} />
    <dl className="rows">{hits.map(t => <div key={t.term} id={slug(t.term)} tabIndex={-1} style={{ gridTemplateColumns: undefined }}><dt>{t.term}</dt><dd><Html inline html={t.def} /></dd></div>)}</dl>{!hits.length && <p className="quiet">No term matches.</p>}</div></div>
}
