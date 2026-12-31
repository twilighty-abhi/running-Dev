/** Progress. Lives only in this browser. */
import { useSyncExternalStore } from 'react'

export interface Answer { id: string; conf: number; right: boolean; t: number }
export interface Run { sim: string; won: boolean; mins: number; burn: number; right: boolean; conf: number; t: number }
export interface State {
  v: 1; stage: number; target: number; calm?: boolean
  /** Item path (for example "learn/safe-delivery/canary-size") to the time it was finished. */
  done: Record<string, number>
  answers: Answer[]
  /** Question id to its place in the review schedule. */
  cards: Record<string, { box: number; due: number }>
  runs: Run[]
  /** Best score, number of plays and last play for each game. */
  games: Record<string, { best: number; plays: number; last: number }>
  /** Local dates with some learning in them. */
  days: string[]
  log: { t: number; x: string }[]
}
const KEY = 'running-dev-v1', DAY = 864e5
const empty = (): State => ({ v: 1, stage: 1, target: 3, done: {}, answers: [], cards: {}, runs: [], games: {}, days: [], log: [] })
const read = (): State => { try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return empty() } }
let S = typeof localStorage === 'undefined' ? empty() : read()
const subs = new Set<() => void>()
export const get = () => S
export function set(p: Partial<State>) {
  S = { ...S, ...p }
  try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* private mode: keep going in memory */ }
  subs.forEach(f => f())
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useStore = () => useSyncExternalStore(sub, get, get)
if (typeof addEventListener !== 'undefined') addEventListener('storage', e => { if (e.key === KEY) { S = read(); subs.forEach(f => f()) } })

export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const touch = (x?: string): Partial<State> => {
  const k = dayKey()
  return { days: S.days.includes(k) ? S.days : [...S.days, k], ...(x ? { log: [{ t: Date.now(), x }, ...S.log].slice(0, 400) } : {}) }
}
export function finish(path: string, x: string) { if (!S.done[path]) set({ done: { ...S.done, [path]: Date.now() }, ...touch(x) }) }
export const undo = (path: string) => { const done = { ...S.done }; delete done[path]; set({ done }) }

export const GAPS = [1, 3, 7, 16, 35, 90]
/** Right answers push a question further away. Wrong ones bring it back tomorrow. */
/** conf is 50, 70 or 90, or 0 where the learner was not asked. Only lesson questions come back for review. */
export function answer(id: string, conf: number, right: boolean) {
  const answers = [...S.answers, { id, conf, right, t: Date.now() }].slice(-2000)
  if (/^(story|incident|replay|sim)\//.test(id)) { set({ answers, ...touch() }); return }
  const c = S.cards[id], due = (b: number) => Date.now() + GAPS[b] * DAY
  const early = c && c.due > Date.now() + DAY / 2
  const box = right ? (early ? c.box : Math.min(GAPS.length - 1, c ? c.box + 1 : 0)) : 0
  set({ answers, cards: { ...S.cards, [id]: { box, due: due(box) } }, ...touch() })
}
export function saveRun(r: Omit<Run, 't'>, title: string) {
  set({ runs: [...S.runs, { ...r, t: Date.now() }].slice(-300), answers: [...S.answers, { id: `sim/${r.sim}`, conf: r.conf, right: r.right, t: Date.now() }],
    ...touch(`incident: ${title}, ${r.won ? `recovered in ${r.mins} min` : 'handed over'}, ${r.burn}% of budget`) })
}
/** Saves a game. Returns true when it beats every earlier play. */
export function saveGame(id: string, score: number, title: string) {
  const g = S.games[id], better = !g || score > g.best
  set({ games: { ...S.games, [id]: { best: better ? score : g.best, plays: (g?.plays ?? 0) + 1, last: Date.now() } }, ...touch(`game: ${title}, ${score}`) })
  return !!g && better
}
export const playedToday = (t?: number) => !!t && dayKey(t) === dayKey()
export const due = (s: State, now = Date.now()) => Object.entries(s.cards).filter(([, c]) => c.due <= now).sort((a, b) => a[1].due - b[1].due).map(([id]) => id)

/** Monday-based weeks: how many days had learning in them, this week and the three before. */
export function weeks(s: State, now = Date.now()) {
  const d = new Date(now); d.setHours(12, 0, 0, 0)
  const monday = d.getTime() - ((d.getDay() + 6) % 7) * DAY
  const first = s.days.length ? new Date([...s.days].sort()[0] + 'T12:00').getTime() : now
  return [3, 2, 1, 0].map(w => {
    const start = monday - w * 7 * DAY
    const keys = Array.from({ length: 7 }, (_, i) => dayKey(start + i * DAY))
    return { n: s.days.filter(k => keys.includes(k)).length, started: start + 6 * DAY >= first - DAY / 2 && (w === 0 || start >= first - DAY) }
  })
}
/** Misses allowed across the last three finished weeks equal one week's target. */
export function budget(s: State, now?: number) {
  const w = weeks(s, now), missed = w.slice(0, 3).filter(x => x.started).reduce((a, x) => a + Math.max(0, s.target - x.n), 0)
  return { weeks: w, missed, left: Math.max(0, s.target - missed), spent: missed > s.target }
}
export function calibration(s: State) {
  return [50, 70, 90].map(conf => { const a = s.answers.filter(x => x.conf === conf); return { conf, n: a.length, right: a.filter(x => x.right).length } })
}
export const exportState = () => JSON.stringify(S, null, 2)
export function importState(text: string) {
  const v = JSON.parse(text)
  if (v?.v !== 1 || typeof v.done !== 'object' || !Array.isArray(v.runs)) throw new Error('This is not a Running Dev progress file.')
  set({ ...empty(), ...v })
}
export const reset = () => set({ ...empty(), calm: S.calm })
