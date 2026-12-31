import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { drills } from './drills/index.ts'
import { games } from './games/catalog.ts'
import { labs } from './labs/catalog.ts'
import { sims } from './sims/index.ts'

interface Hit { u: string; k: string; t: string; s: string }
const extra: Hit[] = [
  ...sims.map(s => ({ u: `/incident/${s.id}`, k: 'Live incident', t: s.title, s: s.summary })), ...drills.map(d => ({ u: `/drills/${d.id}`, k: 'Drill', t: d.title, s: d.summary })),
  ...labs.map(l => ({ u: `/labs/${l.id}`, k: 'Lab', t: l.title, s: l.summary })),
  ...games.map(g => ({ u: `/games/${g.id}`, k: 'Game', t: g.title, s: g.summary })),
  { u: '/toolkit', k: 'Page', t: 'Thinking toolkit', s: 'Mental models' }, { u: '/glossary', k: 'Page', t: 'Glossary', s: 'Terms' }, { u: '/companies', k: 'Page', t: 'How others do it', s: 'Google Amazon Netflix Meta companies' }, { u: '/review', k: 'Page', t: 'Review', s: 'Questions that are due' }, { u: '/about', k: 'Page', t: 'About', s: 'How this course is made' },
]
/** Every word must appear. Titles beat body text, and earlier matches beat later ones. */
export function rank(all: Hit[], q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return all.map(h => {
    const t = h.t.toLowerCase(), s = h.s.toLowerCase(); let n = 0
    for (const w of words) { const i = t.indexOf(w), j = s.indexOf(w); if (i < 0 && j < 0) return { h, n: 0 }; n += i === 0 ? 12 : i > 0 ? (/\W/.test(t[i - 1]) ? 9 : 5) : 2 }
    return { h, n: n + (h.k === 'Lesson' ? 1 : 0) }
  }).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 30).map(x => x.h)
}
export function Palette({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), go = useNavigate(), [q, setQ] = useState(''), [at, setAt] = useState(0), [all, setAll] = useState<Hit[]>(extra)
  useEffect(() => { ref.current?.showModal(); import('virtual:rd-search').then(m => setAll([...m.default, ...extra])) }, [])
  const hits = useMemo(() => rank(all, q), [all, q])
  useEffect(() => { document.getElementById(`hit-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [at])
  const open = (h?: Hit) => { if (h) { close(); go(h.u) } }
  return <dialog ref={ref} className="pal" aria-label="Search" onClose={close} onClick={e => { if (e.target === ref.current) close() }}>
    <input type="search" autoFocus placeholder="Search lessons, incidents and terms" aria-label="Search" role="combobox" aria-expanded={!!hits.length} aria-controls="hits" aria-activedescendant={hits.length ? `hit-${at}` : undefined} value={q} onChange={e => { setQ(e.target.value); setAt(0) }}
      onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(hits.length - 1, at + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)) } else if (e.key === 'Enter') open(hits[at]) }} />
    <ul id="hits" role="listbox" aria-label="Results">{hits.map((h, i) => <li key={h.u + h.k} role="none"><a id={`hit-${i}`} role="option" aria-selected={i === at} href={import.meta.env.BASE_URL + h.u.slice(1)} onMouseMove={() => setAt(i)} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); open(h) }}><span>{h.t}<small>{h.s}</small></span><span>{h.k}</span></a></li>)}
      {q && !hits.length && <li style={{ padding: '14px 22px' }} className="quiet">Nothing matches. Try a shorter word.</li>}</ul>
  </dialog>
}
