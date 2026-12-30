/** Multi-window burn-rate alerts over a simulated stretch of minutes. Thresholds follow the Google SRE Workbook for a 30-day window. */
export interface Rule { name: string; long: number; short: number; rate: number; act: 'page' | 'ticket' }
export const RULES: Rule[] = [
  { name: '14.4x over 1 h and 5 min', long: 60, short: 5, rate: 14.4, act: 'page' },
  { name: '6x over 6 h and 30 min', long: 360, short: 30, rate: 6, act: 'page' },
  { name: '1x over 3 days and 6 h', long: 4320, short: 360, rate: 1, act: 'ticket' },
]
export interface Trouble { errors: number; minutes: number }
const BEFORE = 4320
/** Error ratio per minute: quiet for three days, then trouble, then quiet. */
export function run(slo: number, t: Trouble, simple?: { over: number; percent: number }) {
  const allow = 1 - slo / 100, n = BEFORE + t.minutes + 60, e = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) { const bad = i >= BEFORE && i < BEFORE + t.minutes ? t.errors / 100 : 0; e[i + 1] = e[i] + bad }
  const avg = (i: number, w: number) => (e[i + 1] - e[Math.max(0, i + 1 - w)]) / w
  const first = (test: (i: number) => boolean) => { for (let i = BEFORE; i < n; i++) if (test(i)) return i - BEFORE + 1; return undefined }
  const rules = RULES.map(r => ({ ...r, at: first(i => avg(i, r.long) >= r.rate * allow && avg(i, r.short) >= r.rate * allow) }))
  const pages = rules.filter(r => r.act === 'page' && r.at !== undefined).map(r => r.at!)
  const page = pages.length ? Math.min(...pages) : undefined
  const total = (t.errors / 100) * t.minutes, budget = allow * 43200
  return { rules, page, spent: total / budget, burn: t.errors / 100 / allow, spentAtPage: page === undefined ? undefined : ((t.errors / 100) * Math.min(page, t.minutes)) / budget, naive: simple ? first(i => avg(i, simple.over) >= simple.percent / 100) : undefined }
}
