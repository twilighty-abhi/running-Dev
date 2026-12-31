/** Ship or stop: watch a canary next to the old version, and decide as early as the numbers allow. */
import { rng } from '../drills/index.ts'
export const ROUNDS = 8, STEPS = 30, CANARY = 40, REST = 800, NORMAL = 0.01, CLEAR = 0.025
export interface Release { name: string; rate: number; bad: boolean; a: number[]; b: number[] }
const NAMES = ['faster search', 'new checkout button', 'a library update', 'smaller images', 'login with a passkey', 'a menu in Malayalam', 'new tax rules', 'a cache for menus', 'live order tracking', 'a tidier database query', 'group orders', 'a new payment partner']
function draw(r: () => number, n: number, p: number) { let k = 0; for (let i = 0; i < n; i++) if (r() < p) k++; return k }
/** Half of the releases are bad. Bad ones fail between 2.5% and 5% of requests, good ones 1%, like the old version. */
export function releases(seed: number): Release[] {
  const r = rng(seed), bad = Array.from({ length: ROUNDS }, (_, i) => i < ROUNDS / 2), names = [...NAMES]
  for (let i = bad.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bad[i], bad[j]] = [bad[j], bad[i]] }
  return bad.map(b => {
    const rate = b ? CLEAR + r() * 0.025 : NORMAL, name = names.splice(Math.floor(r() * names.length), 1)[0]
    return { name, rate, bad: b, a: Array.from({ length: STEPS }, () => draw(r, CANARY, rate)), b: Array.from({ length: STEPS }, () => draw(r, REST, NORMAL)) }
  })
}
export const sum = (x: number[], n: number) => x.slice(0, n).reduce((a, b) => a + b, 0)
/** How sure the numbers are after n steps: a log likelihood ratio. Positive means bad. */
export function evidence(x: Release, n: number) {
  const k = sum(x.a, n), m = n * CANARY, p = 0.035
  return k * Math.log(p / NORMAL) + (m - k) * Math.log((1 - p) / (1 - NORMAL))
}
/** An early call is worth more, and a wrong one costs what it would cost in real life. */
export const points = (right: boolean, n: number) => (right ? 5 + Math.round(5 * (1 - n / STEPS)) : 0)
export const TOP = ROUNDS * 10
