import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useWidth } from '../hooks.ts'
import { get, saveRun } from '../store.ts'
import { CopyButton, Gauges, Seg } from '../ui.tsx'
import { idx } from '../data.ts'
import { clone, needed, PER, play, type Base, type Sim } from './types.ts'

const KIND = { main: ['var(--ink)', 3.5, ''], bad: ['var(--red)', 2, ''], want: ['var(--ink2)', 1.5, '3 5'] } as const
type Phase = 'guess' | 'run' | 'done'

/** `picked` is the cause someone already chose on the front page. */
export function Player({ sim, picked }: { sim: Sim; picked?: number }) {
  const s = useRef<Base>(null as never), before = useRef<Base>(null as never)
  if (!s.current) s.current = sim.start()
  const [, paint] = useState(0), [phase, setPhase] = useState<Phase>('guess'), [on, setOn] = useState(false), [fast, setFast] = useState(false)
  const [guess, setGuess] = useState<number | undefined>(picked), [conf, setConf] = useState<number>()
  const start = (): [number, string][] => sim.before.map(([m, x]) => [m * PER, x])
  const [log, setLog] = useState<[number, string][]>(start)
  const [res, setRes] = useState<{ won: boolean; mins: number; burn: number; first?: number }>()
  const [expert] = useState(() => play(sim, x => sim.expert(x)))
  const end = useRef<HTMLDivElement>(null)
  const say = (x: string) => setLog(l => [[s.current.t, x], ...l])

  const over = (won: boolean) => {
    const prev = get().runs.filter(r => r.sim === sim.id && r.won).sort((a, b) => a.burn - b.burn)[0]
    const r = { won, mins: Math.ceil(s.current.t / PER), burn: +(s.current.burn * 100).toFixed(1), first: prev?.burn }
    setOn(false); setPhase('done'); setRes(r); say(won ? sim.win : 'You hand over to the incident commander.')
    saveRun({ sim: sim.id, won, mins: r.mins, burn: r.burn, right: guess === sim.answer, conf: conf ?? 50 }, sim.title)
  }
  const tick = () => {
    for (let i = 0; i < (fast ? 3 : 1); i++) {
      before.current = clone({ ...s.current, h: [] }); sim.step(s.current)
      const x = sim.tell?.(before.current, s.current); if (x) say(x)
      if (s.current.ok >= needed) return over(true)
      if (s.current.t >= sim.limit * PER) return over(false)
    }
    paint(n => n + 1)
  }
  const live = useRef(tick); live.current = tick
  useEffect(() => { if (!on) return; const t = setInterval(() => live.current(), 190); return () => clearInterval(t) }, [on])
  useEffect(() => { if (phase === 'done') end.current?.focus() }, [phase])
  const again = () => { s.current = sim.start(); setPhase('guess'); setOn(false); setGuess(undefined); setConf(undefined); setLog(start()); setRes(undefined); scrollTo({ top: 0 }) }
  const act = (x: string) => { say(x); paint(n => n + 1) }
  const clock = (t: number) => { const m = (sim.clock + Math.floor(t / PER) + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }
  const share = () => {
    const a = s.current.h.filter(r => r[0] >= 0), top = Math.max(...s.current.h.map(r => r[1]), 1)
    const bars = Array.from({ length: 16 }, (_, i) => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor((a[Math.floor((i * (a.length - 1)) / 15)][1] / top) * 7.99))]).join('')
    return `Running Dev: ${sim.title}\n${res!.won ? `Recovered in ${res!.mins} min` : `Handed over after ${res!.mins} min`}, ${res!.burn}% of the month's error budget\n${bars}\n${location.origin}${import.meta.env.BASE_URL}incident/${sim.id}`
  }
  const L = sim.lesson && idx.lessons[sim.lesson]
  return (
    <div className="stack gl">
      <div className="inc">
        <div className="stack g28">
          <Gauges items={[{ v: clock(s.current.t), label: 'Time' }, ...sim.gauges(s.current), { v: (s.current.burn * 100).toFixed(1) + '%', label: "Of the month's error budget" }]} />
          <div className="stack chartbox">
            <div className="row small quiet" style={{ gap: '4px 24px' }}>{sim.lines.map(l => <span key={l.label}><svg width="24" height="10" aria-hidden="true"><path d="M0 5H24" stroke={KIND[l.kind][0]} strokeWidth={KIND[l.kind][1]} strokeDasharray={KIND[l.kind][2]} /></svg> {l.label}</span>)}</div>
            <Chart sim={sim} h={s.current.h} clock={clock} />
          </div>
          <div className="row"><button disabled={phase !== 'run'} onClick={() => setOn(!on)}>{phase === 'run' && !on ? 'Resume' : 'Pause'}</button><button disabled={phase !== 'run'} onClick={() => setFast(!fast)}>{fast ? 'Normal speed' : 'Speed up'}</button><button onClick={again}>Start over</button></div>
        </div>
        <div className="stack g20">
          {phase === 'guess' ? <>
            <div className="stack g8"><h2>{sim.ask}</h2><p className="quiet">Commit before you touch anything. The answer comes at the end.</p></div>
            <div className="opts">{sim.causes.map((c, i) => <button key={c} aria-pressed={guess === i} onClick={() => setGuess(i)}>{c}</button>)}</div>
            <div className="stack g8"><span className="quiet">How sure are you?</span><Seg label="How sure are you?" value={conf ?? 0} options={[[50, '50%'], [70, '70%'], [90, '90%']]} onPick={setConf} /></div>
            <div><button className="go pop" disabled={guess === undefined || !conf} onClick={() => { setPhase('run'); setOn(true); if (innerWidth <= 640) document.querySelector('.chartbox')?.scrollIntoView({ block: 'start' }) }}>Start the clock</button></div>
          </> : <>
            <h2>{phase === 'run' ? 'What do you do?' : 'What you did'}</h2>
            {phase === 'run' && <>
              <div className="opts">{sim.acts.map(a => <button key={a.id} disabled={a.off?.(s.current)} className={a.off?.(s.current) ? 'dim' : ''} onClick={() => act(a.run(s.current))}>{a.label}</button>)}</div>
              {sim.dials?.map(d => <div key={d.id} className="stack g8"><span className="quiet">{d.label}</span><Seg label={d.label} value={d.get(s.current)} options={d.options} onPick={v => act(d.set(s.current, v))} /></div>)}
            </>}
            <ul className="log" aria-live="polite">{log.slice(0, phase === 'run' ? 7 : 20).map(([t, x], i) => <li key={log.length - i}><time>{clock(t)}</time><span>{x}</span></li>)}</ul>
          </>}
        </div>
      </div>
      {res && <div className="result stack gl" tabIndex={-1} ref={end}>
        <h2>{!res.won ? 'It is still down, and someone else takes over' : res.first !== undefined && res.burn < res.first ? 'Recovered, and your best run yet' : 'Recovered'}</h2>
        <div className="report"><div><b>{res.mins} min</b><span>to {res.won ? 'recover' : 'hand over'}</span></div><div><b>{res.burn}%</b><span>of the budget spent</span></div><div><b>{expert.burn}%</b><span>in an expert run</span></div></div>
        <div className="two">
          <div className="stack"><h3>{guess === sim.answer ? `You called it, at ${conf}% sure` : `You said: ${sim.causes[guess!].toLowerCase()}`}</h3>{sim.explain.map(x => <p key={x}>{x}</p>)}<p>{sim.next}</p>{L && <p><Link to={`/learn/${sim.lesson}`}>Read the lesson: {L.title}</Link></p>}</div>
          <div className="stack"><h3>Share it without spoilers</h3><pre className="plain">{share()}</pre><div className="row"><CopyButton text={share()}>Copy result</CopyButton><button className="go" onClick={again}>{res.won ? 'Beat this run' : 'Try again'}</button></div></div>
        </div>
      </div>}
      <p className="small quiet">A simplified model. {sim.model}</p>
    </div>
  )
}

function Chart({ sim, h, clock }: { sim: Sim; h: number[][]; clock: (t: number) => string }) {
  const [ref, w] = useWidth<SVGSVGElement>()
  const H = w < 480 ? 200 : 270, l = 44, r = 8, b = 26, tp = 10, t = h.at(-1)![0], x0 = h[0][0], x1 = Math.max(x0 + 18 * PER, t + PER)
  const X = (v: number) => l + ((v - x0) / (x1 - x0)) * (w - l - r), Y = (v: number) => H - b - (Math.min(v, sim.max) / sim.max) * (H - b - tp)
  const path = (i: number) => h.map((q, j) => `${j ? 'L' : 'M'}${X(q[0]).toFixed(1)} ${Y(q[i]).toFixed(1)}`).join('')
  const span = (x1 - x0) / PER, every = Math.max(2, Math.ceil(span / (w < 480 ? 3 : 6) / 2) * 2), first = Math.ceil(x0 / PER)
  return <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${H}`} style={{ height: H }} role="img" aria-label={`${sim.lines[0].label}: now ${sim.unit(Math.round(h.at(-1)![1]))}`}>
    {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}><path d={`M${l} ${Y(f * sim.max)}H${w - r}`} stroke="var(--line)" /><text x={l - 8} y={Y(f * sim.max) + 5} textAnchor="end">{sim.unit(f * sim.max)}</text></g>)}
    {Array.from({ length: Math.ceil(span / every) }, (_, i) => (first + i * every) * PER).filter(m => X(m) < w - 30).map(m => <text key={m} x={X(m)} y={H - 5}>{clock(m)}</text>)}
    {sim.lines.map((ln, i) => [ln, i] as const).sort((a, z) => (a[0].kind === 'main' ? 1 : 0) - (z[0].kind === 'main' ? 1 : 0)).map(([ln, i]) => <path key={ln.label} d={path(i + 1)} fill="none" stroke={KIND[ln.kind][0]} strokeWidth={KIND[ln.kind][1]} strokeDasharray={KIND[ln.kind][2]} />)}
    <circle cx={X(t)} cy={Y(h.at(-1)![1])} r="6" fill="var(--ink)" />
  </svg>
}
