/** A small queue: random arrivals, several workers, a limit on waiting, impatient clients. Seeded, so results repeat. */
import { rng } from '../drills/index.ts'
export interface Q { busy: number; workers: number; limit: number; spread: 'steady' | 'mixed' }
const MEAN = 100 // ms of work per request
export function simulate({ busy, workers, limit, spread }: Q, n = 20000) {
  const r = rng(7), exp = () => -Math.log(1 - r()), gap = MEAN / (workers * (busy / 100))
  const free = new Array<number>(workers).fill(0), waiting: number[] = [], out: number[] = []
  let t = 0, turned = 0
  for (let i = 0; i < n; i++) {
    t += exp() * gap
    while (waiting.length && waiting[0] <= t) waiting.shift()
    if (waiting.length >= limit) { turned++; continue }
    // Mixed work: one request in twenty is about ten times as long. The mean stays the same.
    const work = spread === 'steady' ? MEAN : (r() < 0.05 ? 7 : 0.684) * MEAN
    let k = 0; for (let j = 1; j < workers; j++) if (free[j] < free[k]) k = j
    const start = Math.max(t, free[k]); free[k] = start + work
    if (start > t) { let j = waiting.length; while (j && waiting[j - 1] > start) j--; waiting.splice(j, 0, start) }
    if (i > n / 20) out.push(start + work - t)
  }
  out.sort((a, b) => a - b)
  const p = (q: number) => Math.round(out[Math.min(out.length - 1, Math.floor(out.length * q))] ?? 0)
  return { p50: p(0.5), p99: p(0.99), turned: turned / n }
}
