/** Find the change: one commit broke the build. Every test takes ten minutes, so halve. */
import { rng } from '../drills/index.ts'
export interface Hunt { n: number; tests: number; story: string; broken: number }
export const hunts: Hunt[] = [
  { n: 8, tests: 3, story: 'It worked on Monday. Eight commits later it does not.', broken: 0 },
  { n: 16, tests: 4, story: 'A page became slow at some point this week.', broken: 0 },
  { n: 64, tests: 6, story: 'Nobody looked at the memory graph for a month.', broken: 0 },
  { n: 60, tests: 6, story: 'Some of these commits do not build, so you cannot test them.', broken: 14 },
  { n: 128, tests: 7, story: 'A whole quarter of changes, and seven tests.', broken: 0 },
]
export interface Search { n: number; first: number; skip: Set<number>; lo: number; hi: number; used: number }
/** Commits are 0 to n-1. `first` is the first bad one: it and everything after it fail. The last is known to be bad. */
export function begin(h: Hunt, seed: number): Search {
  const r = rng(seed), skip = new Set<number>()
  while (skip.size < h.broken) { const i = Math.floor(r() * (h.n - 1)); skip.add(i) }
  let first = Math.floor(r() * h.n); while (skip.has(first)) first = Math.floor(r() * h.n)
  return { n: h.n, first, skip, lo: 0, hi: h.n - 1, used: 0 }
}
/** Commits that can still be the first bad one. A commit that does not build is never the answer. */
export const open = (s: Search) => Array.from({ length: s.hi - s.lo + 1 }, (_, i) => s.lo + i).filter(i => !s.skip.has(i))
export function probe(s: Search, i: number): Search { return { ...s, used: s.used + 1, ...(i >= s.first ? { hi: Math.min(s.hi, i) } : { lo: Math.max(s.lo, i + 1) }) } }
export const canTest = (s: Search, i: number) => i >= s.lo && i < s.hi && !s.skip.has(i)
export function middle(s: Search) { const o = open(s); return o[Math.floor((o.length - 1) / 2)] }
