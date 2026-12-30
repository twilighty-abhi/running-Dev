/** Who gets hurt when one customer sends poison. 1,200 customers on 12 workers. */
export type Shape = 'shared' | 'cells' | 'shuffle'
export const CUSTOMERS = 1200, WORKERS = 12
const choose = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return Math.round(r) }
/** size: workers per cell, or workers dealt to each customer. */
export function hurt(shape: Shape, size: number) {
  if (shape === 'shared') return { down: CUSTOMERS, degraded: 0, groups: 1 }
  if (shape === 'cells') return { down: CUSTOMERS / (WORKERS / size), degraded: 0, groups: WORKERS / size }
  const hands = choose(WORKERS, size), same = CUSTOMERS / hands
  // Share at least one worker with the noisy customer, but not all of them: slower, still served after a retry.
  const none = choose(WORKERS - size, size) / hands
  return { down: Math.max(1, Math.round(same)), degraded: Math.round(CUSTOMERS * (1 - none) - same), groups: hands }
}
/** The workers dealt to one customer, always the same for that customer. */
export function hand(customer: number, size: number) {
  const pool = Array.from({ length: WORKERS }, (_, i) => i); let x = (customer + 1) * 2654435761 >>> 0
  const out: number[] = []; while (out.length < size) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; out.push(pool.splice(x % pool.length, 1)[0]) }
  return out.sort((a, b) => a - b)
}
