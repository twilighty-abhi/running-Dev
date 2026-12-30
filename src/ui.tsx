import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { answer, useStore } from './store.ts'
import type { Level, Question, Source } from './types.ts'

const BASE = import.meta.env.BASE_URL
/** Renders HTML built from this repository's own content. Links that start with / stay inside the app. */
export function Html({ html, className, inline }: { html: string; className?: string; inline?: boolean }) {
  const go = useNavigate()
  const fixed = useMemo(() => html.replaceAll('href="/', `href="${BASE}`), [html])
  const click = useCallback((e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a')
    const h = a?.getAttribute('href')
    if (!h?.startsWith(BASE) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
    e.preventDefault()
    go('/' + h.slice(BASE.length))
  }, [go])
  const T = inline ? 'span' : 'div'
  return <T className={className} onClick={click} dangerouslySetInnerHTML={{ __html: fixed }} />
}

export const LEVEL: Record<Level, string> = { recap: 'Recap', operate: 'Operate', diagnose: 'Diagnose', design: 'Design', expert: 'Expert' }

export function Head({ title, children, back }: { title: ReactNode; children?: ReactNode; back?: ReactNode }) {
  return <div className="stack">{back && <p className="small quiet">{back}</p>}<h1>{title}</h1>{children && <div className="quiet">{children}</div>}</div>
}

/** One question: choose, say how sure you are, then see why. */
export function Ask({ id, q, onDone, compact }: { id: string; q: Question; onDone?: (right: boolean) => void; compact?: boolean }) {
  const [pick, setPick] = useState<number>(), [conf, setConf] = useState<number>()
  const shown = conf !== undefined, right = pick === q.answer
  const lock = (c: number) => { setConf(c); answer(id, c, right); onDone?.(right) }
  return (
    <div className="stack g20">
      <Html inline html={q.q} className={compact ? 'verdict' : 'verdict'} />
      <div className="opts">
        {q.options.map((o, i) => <button key={i} disabled={shown} aria-pressed={pick === i} className={shown ? (i === q.answer ? 'yes' : i === pick ? 'no' : 'dim') : ''} onClick={() => setPick(i)}>{o}</button>)}
      </div>
      {!shown && pick !== undefined && <div className="row"><span className="quiet">How sure are you?</span>{[50, 70, 90].map(c => <button key={c} onClick={() => lock(c)}>{c}%</button>)}</div>}
      {shown && <div className="stack g8" role="status"><p className="verdict">{right ? `Right, at ${conf}% sure.` : `Not this time. The answer is: ${q.options[q.answer]}`}</p><Html inline html={q.why} /></div>}
    </div>
  )
}

export function Sources({ list, verified, applies }: { list: Source[]; verified?: string; applies?: string }) {
  return <div className="stack g8 small">
    <h3>Sources</h3>
    <ul className="quiet" style={{ paddingLeft: 20, display: 'grid', gap: 6 }}>{list.map(s => <li key={s.url}><a href={s.url}>{s.title}</a>{s.note && <>. <Html inline html={s.note} /></>}</li>)}</ul>
    {verified && <p className="quiet">Checked on {new Date(verified + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}{applies ? `, for ${applies}` : ''}.</p>}
  </div>
}

export const Gauges = ({ items }: { items: { v: ReactNode; label: string; tone?: 'bad' | 'good' | '' }[] }) =>
  <div className="gauges">{items.map(g => <div key={g.label}><b className={g.tone || undefined}>{g.v}</b><span>{g.label}</span></div>)}</div>

export function CopyButton({ text, children }: { text: string; children: ReactNode }) {
  const [s, set] = useState<string>()
  return <button onClick={() => navigator.clipboard.writeText(text).then(() => { set('Copied'); setTimeout(() => set(undefined), 1500) }, () => set('Select the text to copy it'))}>{s ?? children}</button>
}
export const Seg = <T extends string | number>({ value, options, onPick, label }: { value: T; options: [T, ReactNode][]; onPick: (v: T) => void; label: string }) =>
  <div className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{l}</button>)}</div>
export const Loading = () => <div className="in band quiet" role="status">Loading</div>
export function Done({ path }: { path: string }) { return useStore().done[path] ? <>Done</> : null }

export function Slider({ id, label, value, min, max, step = 1, show, onChange }: { id: string; label: string; value: number; min: number; max: number; step?: number; show?: string; onChange: (v: number) => void }) {
  return <div><label htmlFor={id}>{label}: <span className="num">{show ?? value}</span></label><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /></div>
}
export function Choice<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: [T, ReactNode][]; onPick: (v: T) => void }) {
  return <div className="stack g8" role="group" aria-label={label}><h3>{label}</h3><div className="opts">{options.map(([v, l]) => <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{l}</button>)}</div></div>
}
