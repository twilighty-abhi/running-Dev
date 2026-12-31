/** Judgement calls: Twelve weeks, and Big enough. */
import { useMemo, useState } from 'react'
import { rng } from '../drills/index.ts'
import { useKeys } from '../hooks.ts'
import { gameById } from './catalog.ts'
import { blocks, fresh, good, Over, shuffle, Steps, Why } from './Shell.tsx'
import { needs, sizes } from './sizes.ts'
import { begin, choose, METERS, over, score, WEEKS, type Side } from './weeks.ts'

/** Says which of the four a choice moves a lot, and not in which direction. */
const moves = (s: Side) => { const x = METERS.filter((_, i) => Math.abs(s.fx[i]) >= 8); return x.length ? `Matters for: ${x.join(', ').toLowerCase()}` : 'Changes little' }
const ENDS: Record<string, string> = { Customers: 'Too many customers left.', Team: 'The team is gone.', Money: 'The money ran out.', Product: 'The product stood still for too long.' }
export function TwelveWeeks() {
  const game = gameById('twelve-weeks')!, [q, setQ] = useState(() => begin(fresh())), end = over(q), take = (s: 'a' | 'b') => { if (!end) setQ(choose(q, s)) }
  useKeys(k => { if (k === '1') take('a'); if (k === '2') take('b') })
  const n = score(q)
  return <div className="stack g20 weeks12"><dl className="meters">{METERS.map((m, i) => <div key={m} className={q.m[i] < 25 ? 'low' : ''} style={{ '--f': q.m[i] / 100 } as React.CSSProperties}><dt>{m}</dt><dd>{q.m[i]}</dd></div>)}</dl>
    {q.last && <p className="then" role="status">{q.last}</p>}
    {end ? <Over game={game} score={n} say={q.out ? ENDS[q.out] : n >= 80 ? 'They want you to stay' : 'You made it through the quarter'} again={() => setQ(begin(fresh()))}><p className="small">{q.out ? `It ended after week ${q.week - 1}.` : 'Half of the score is for lasting twelve weeks. The other half is how well the four are doing.'}</p></Over>
      : <><div className="alert sun" key={q.week}><span className="time">Week {q.week} of {WEEKS}</span><h2>{q.card.t}</h2><p>{q.card.who}</p></div>
        <div className="calls two2 tall">{(['a', 'b'] as const).map((s, i) => <button key={s} onClick={() => take(s)}><span><b>{q.card[s].say}</b><small>{moves(q.card[s])}</small></span><kbd>{i + 1}</kbd></button>)}</div></>}</div>
}

export function BigEnough() {
  const game = gameById('big-enough')!, N = 8, [seed, setSeed] = useState(fresh), set = useMemo(() => { const r = rng(seed), by = (a: number, n: number) => shuffle(needs.filter(x => x.a === a), r).slice(0, n); return shuffle([...by(0, 3), ...by(1, 2), ...by(2, 2), ...by(3, 1)], r) }, [seed]), [marks, setMarks] = useState<boolean[]>([]), [pick, setPick] = useState<number>()
  const at = pick === undefined ? marks.length : marks.length - 1, x = set[at], choose = (i: number) => { if (pick === undefined && x && i < sizes.length) { setPick(i); setMarks([...marks, i === x.a]) } }
  useKeys(k => { if (/^[1-4]$/.test(k)) choose(+k - 1) })
  if (!x) { const n = marks.filter(Boolean).length; return <Over game={game} score={n} say={n === N ? 'Nobody overpaid, and nobody got hurt' : good(n, N)} marks={blocks(marks)} again={() => { setSeed(fresh()); setMarks([]); setPick(undefined) }} /> }
  return <div className="stack g20"><div className="row apart"><p className="ask">What is the smallest setup that does the job?</p><Steps marks={marks} of={N} /></div>
    <div className="alert sun" key={at}><h2>{x.t}</h2><p>{x.more}</p></div>
    <div className="calls four4 tall">{sizes.map(([t, d], i) => <button key={t} disabled={pick !== undefined} className={pick === undefined ? '' : i === x.a ? 'yes' : i === pick ? 'no' : 'dim'} onClick={() => choose(i)}><span><b>{t}</b><small>{d}</small></span><kbd>{i + 1}</kbd></button>)}</div>
    {pick !== undefined && <Why ok={pick === x.a} text={`${pick === x.a ? '' : pick < x.a ? 'Too small. ' : 'More than it needs. '}${x.why}`} last={marks.length === N} next={() => setPick(undefined)} />}</div>
}
