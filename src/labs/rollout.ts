/** Rollout model: 20 locations, waves, a wait after each wave, and bugs that show at different speeds. */
export const PLANS: { name: string; waves: number[] }[] = [
  { name: 'All 20 at once', waves: [20] }, { name: '2, then 18', waves: [2, 18] }, { name: '1, 3, 6, 10', waves: [1, 3, 6, 10] }, { name: '1, 1, 2, 4, 5, 7', waves: [1, 1, 2, 4, 5, 7] },
]
export const ARM = [15, 16, 17, 18, 19]
export type Bug = 'none' | 'fast' | 'slow' | 'arm'
export interface Result { frames: number[][]; hurt: number[]; damage: number; hours: number; rolledBack: boolean }
export function release(waves: number[], wait: number, armFirst: boolean, bug: Bug): Result {
  const order = Array.from({ length: 20 }, (_, i) => i)
  if (armFirst) { order.splice(15, 1); order.splice(waves[0] - 1, 0, 15) }
  const shows = bug === 'slow' ? 20 : 2, sick = (i: number) => bug !== 'none' && (bug !== 'arm' || ARM.includes(i))
  const at = new Map<number, number>(), frames: number[][] = []
  let t = 0, k = 0
  for (const n of waves) {
    order.slice(k, k + n).forEach(i => at.set(i, t)); k += n
    frames.push([...at.keys()])
    const last = k >= 20, watch = last ? 60 : wait
    const hurt = [...at.keys()].filter(sick), seen = Math.min(...hurt.map(i => Math.max(at.get(i)! + shows, t)))
    if (hurt.length && seen <= t + watch) return { frames, hurt, damage: hurt.reduce((a, i) => a + seen - at.get(i)! + 3, 0), hours: (seen + 3) / 60, rolledBack: true }
    if (!last) t += wait + 5
  }
  return { frames, hurt: [], damage: 0, hours: t / 60, rolledBack: false }
}
/** 200 releases: 120 clean, the rest split between the three bugs. */
export function average(waves: number[], wait: number, armFirst: boolean) {
  const mix: [Bug, number][] = [['none', 120], ['fast', 27], ['slow', 27], ['arm', 26]]
  return { damage: mix.reduce((a, [b, n]) => a + release(waves, wait, armFirst, b).damage * n, 0) / 200, hours: release(waves, wait, armFirst, 'none').hours }
}
