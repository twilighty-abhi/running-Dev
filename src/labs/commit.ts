/** Three years of usage against a promise to pay for part of it. All money in thousands of dollars a month at on-demand price. */
export const FUTURES = { grow: { name: 'You grow 4% a month', f: (m: number) => 1.04 ** m }, flat: { name: 'You stay about the same', f: (m: number) => 1 + 0.05 * Math.sin(m / 2) }, fall: { name: 'In month 10 you move two thirds of it away', f: (m: number) => (m < 10 ? 1 : 0.35) }, arm: { name: 'You halve the usage with better code in month 14', f: (m: number) => (m < 14 ? 1.02 ** m : 0.66) } }
export type Future = keyof typeof FUTURES
export const TERMS = { 0: 0, 1: 0.28, 3: 0.46 } as const
export type Term = 1 | 3
export function plan(level: number, term: Term, future: Future, ladder: boolean) {
  const off = TERMS[term], months = 36, rows: { use: number; cover: number; paid: number }[] = []
  for (let m = 0; m < months; m++) {
    const use = 100 * FUTURES[future].f(m)
    // A one-year promise is renewed at the level you still use. A ladder buys in quarters, so each step follows usage.
    const at = term === 3 ? 0 : Math.floor(m / 12) * 12, base = (k: number) => Math.min(level * 100, FUTURES[future].f(k) * 100 * level)
    const cover = ladder ? [0, 3, 6, 9].reduce((a, q) => a + (m >= q ? base(term === 3 ? q : q + Math.floor((m - q) / 12) * 12) / 4 : 0), 0) : base(at)
    rows.push({ use, cover, paid: cover * (1 - off) + Math.max(0, use - cover) })
  }
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0), od = sum(r => r.use), paid = sum(r => r.paid)
  return { rows, od, paid, saved: (od - paid) / od, wasted: sum(r => Math.max(0, r.cover - r.use) * (1 - off)), used: sum(r => Math.min(r.cover, r.use)) / Math.max(1, sum(r => r.cover)), covered: sum(r => Math.min(r.cover, r.use)) / od }
}
