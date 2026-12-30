/** A live incident: a small seeded model that moves in 5-second ticks while the learner acts on it. */
export const PER = 12 // ticks in a minute
export interface Base { t: number; h: number[][]; burn: number; ok: number }
export interface Act<S> { id: string; label: string; off?: (s: S) => boolean; run: (s: S) => string }
export interface Dial<S> { id: string; label: string; options: [number, string][]; get: (s: S) => number; set: (s: S, v: number) => string }
export interface Sim<S extends Base = any> {
  id: string; title: string; summary: string; part: string
  brief: string; ask: string; causes: string[]; answer: number
  /** Clock at t = 0, in minutes after midnight. */
  clock: number
  /** What was already in the log when the page arrived: [minute, text]. */
  before: [number, string][]
  start: () => S
  step: (s: S) => void
  /** Text for the log when something changed during the last tick. */
  tell?: (before: S, now: S) => string | undefined
  gauges: (s: S) => { v: string; label: string; tone?: 'bad' | 'good' | '' }[]
  /** Lines on the chart. The first is what customers get. h rows are [t, ...values]. */
  lines: { label: string; kind: 'main' | 'bad' | 'want' }[]
  max: number; unit: (v: number) => string
  acts: Act<S>[]; dials?: Dial<S>[]
  /** Minutes until someone else takes over. */
  limit: number
  /** What an expert does at each tick. Used for the comparison score and by the tests. */
  expert: (s: S) => void
  win: string
  explain: string[]; next: string
  lesson?: string
  model: string
}
export const clone = <T,>(s: T): T => structuredClone(s)
/** Error budget: 99.9% over 30 days allows 43.2 minutes of full outage. */
export const spend = (failing: number) => (Math.max(0, Math.min(1, failing)) * (5 / 60)) / 43.2
export const needed = PER * 2 // healthy ticks before it counts as recovered
export function play<S extends Base>(sim: Sim<S>, policy: (s: S, i: number) => void) {
  const s = sim.start()
  for (let i = 0; s.t < sim.limit * PER && s.ok < needed; i++) { policy(s, i); sim.step(s) }
  return { won: s.ok >= needed, mins: Math.ceil(s.t / PER), burn: +(s.burn * 100).toFixed(1), s }
}
