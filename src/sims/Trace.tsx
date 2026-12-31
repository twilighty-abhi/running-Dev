import type { Base, Sim } from './types.ts'
/** What the graphs looked like when the page arrived: real output of the incident's model. */
export function Trace({ sim, h = 220, w = 640 }: { sim: Sim; h?: number; w?: number }) {
  const rows = (sim.start() as Base).h, x0 = rows[0][0], x1 = rows.at(-1)![0], top = Math.max(...rows.flatMap(r => r.slice(1).filter((_, i) => sim.lines[i]?.kind !== 'want'))) * 1.08 || 1
  const X = (t: number) => ((t - x0) / (x1 - x0 || 1)) * w, Y = (v: number) => h - 4 - (Math.min(v, top) / top) * (h - 12)
  return <svg className="trace" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
    {[0, 0.5, 1].map(f => <path key={f} className="grid" d={`M0 ${Y(top * f)}H${w}`} />)}
    {sim.lines.map((l, i) => <path key={l.label} className={l.kind} d={rows.map((r, j) => `${j ? 'L' : 'M'}${X(r[0]).toFixed(1)} ${Y(r[i + 1]).toFixed(1)}`).join('')} />)}
    <circle cx={w} cy={Y(rows.at(-1)![1])} r={w > 400 ? 8 : 6} fill="var(--ink)" />
  </svg>
}
