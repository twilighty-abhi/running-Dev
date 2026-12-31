/** Number drills: fresh questions every round, always the same for a given seed. */
export interface DrillQ { q: string; answer: number; unit: string; within: number; work: string[] }
export interface Drill { id: string; title: string; summary: string; part: string; rule: string; handy: string[]; round: (r: () => number) => DrillQ[] }

/** Small seeded generator (mulberry32). */
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)]
export const fmt = (n: number) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en') : +n.toPrecision(3) + '')
const loose = 'Being within a factor of two counts as right.'
const close = 'Answers within 5% count as right.'

export const drills: Drill[] = [
  { id: 'users-to-requests', part: 'judgement', title: 'Users to requests', summary: 'Turn a user count into the load you must survive at peak.', rule: loose,
    handy: ['A day has 86,400 seconds. Call it 100,000.', 'Peak is often 3 to 5 times the average.'],
    round: r => [0, 1, 2, 3].map(() => {
      const users = pick(r, [2e3, 1e4, 5e4, 2e5, 1e6, 5e6]), per = pick(r, [20, 50, 100, 200]), peak = pick(r, [3, 4, 5, 10]), a = (users * per * peak) / 86400
      return { q: `${users.toLocaleString('en')} people use the app each day and make about ${per} requests each. Peak is ${peak} times the average. How many requests a second at peak?`, answer: a, unit: 'requests a second', within: 2, work: [`${users.toLocaleString('en')} x ${per} = ${(users * per).toLocaleString('en')} requests a day`, `Divide by 86,400: ${fmt((users * per) / 86400)} a second on average`, `Times ${peak} at peak: ${fmt(a)}`] }
    }) },
  { id: 'requests-to-servers', part: 'judgement', title: 'Requests to servers', summary: 'Little\'s law, headroom, and one spare.', rule: 'Exact answers only. Round servers up.',
    handy: ['In progress = arrival rate x time in system.', 'Plan for 60% busy, so a spike or a lost server does not tip you over.'],
    round: r => [0, 1, 2, 3].map(() => {
      const rps = pick(r, [120, 300, 600, 1500, 4000]), ms = pick(r, [50, 80, 120, 200]), w = pick(r, [8, 16, 32]), busy = (rps * ms) / 1000, need = Math.ceil(busy / (w * 0.6) - 1e-9) + 1
      return { q: `${rps.toLocaleString('en')} requests a second, ${ms} ms each. A server handles ${w} at once. Run them at most 60% busy and keep one spare. How many servers?`, answer: need, unit: 'servers', within: 1, work: [`In progress: ${rps} x ${ms / 1000} s = ${fmt(busy)}`, `Usable per server: ${w} x 0.6 = ${fmt(w * 0.6)}`, `${fmt(busy)} / ${fmt(w * 0.6)} rounds up to ${need - 1}, plus one spare: ${need}`] }
    }) },
  { id: 'error-budget', part: 'observability', title: 'Error budgets', summary: 'How much failure a target allows, and how fast you are spending it.', rule: close,
    handy: ['30 days is 43,200 minutes.', 'Burn rate = error rate divided by the allowed error rate.'],
    round: r => [0, 1, 2, 3].map(i => {
      const slo = pick(r, [99, 99.5, 99.9, 99.95, 99.99]), allow = (100 - slo) / 100
      if (i % 2 === 0) return { q: `Your target is ${slo}% over 30 days. How many minutes of full outage does that allow?`, answer: 43200 * allow, unit: 'minutes', within: 1.05, work: [`Allowed failure: ${fmt(allow * 100)}%`, `43,200 minutes x ${fmt(allow)} = ${fmt(43200 * allow)}`] }
      const burn = pick(r, [2, 6, 10, 14.4])
      return { q: `Your target is ${slo}% over 30 days, and errors are running at ${burn} times the allowed rate. How many hours until the whole budget is gone?`, answer: 720 / burn, unit: 'hours', within: 1.05, work: ['At a burn rate of 1 the budget lasts the full 30 days, or 720 hours', `720 / ${burn} = ${fmt(720 / burn)}`] }
    }) },
  { id: 'canary-time', part: 'safe-delivery', title: 'How long must the canary run?', summary: 'Find out whether your canary can see the bug at all.', rule: loose,
    handy: ['Failures seen = traffic x canary share x failure rate x time.'],
    round: r => [0, 1, 2, 3].map(() => {
      const rps = pick(r, [5, 40, 100, 600, 3000]), share = pick(r, [1, 5, 10, 25, 50]), one = pick(r, [100, 200, 500]), a = 10 / (rps * 60 * (share / 100) * (1 / one))
      return { q: `The service takes ${rps.toLocaleString('en')} requests a second. The canary gets ${share}%, and the bug fails 1 request in ${one}. How many minutes until you have seen 10 failures?`, answer: a, unit: 'minutes', within: 2, work: [`Canary traffic: ${fmt((rps * share) / 100)} a second, or ${fmt((rps * share * 60) / 100)} a minute`, `Failures: ${fmt((rps * share * 60) / 100 / one)} a minute`, `10 / ${fmt((rps * share * 60) / 100 / one)} = ${fmt(a)}`] }
    }) },
  { id: 'restore-time', part: 'recovery', title: 'How long does a restore take?', summary: 'Work out how long you are down before the day you find out.', rule: loose,
    handy: ['1 TB is 1,000 GB.', 'A copy moves at the speed of its slowest step.', 'After the copy, the log since the last backup still has to be replayed.'],
    round: r => [0, 1, 2, 3].map(() => {
      const gb = pick(r, [50, 200, 800, 2000, 6000]), net = pick(r, [100, 250, 500, 1000]), disk = pick(r, [150, 300, 600]), log = pick(r, [6, 12, 24]), rate = pick(r, [4, 6, 12]), slow = Math.min(net, disk), copy = (gb * 1000) / slow / 3600, replay = log / rate, a = copy + replay
      return { q: `The backup is ${gb.toLocaleString('en')} GB. The network gives ${net} MB a second and the new disk writes ${disk} MB a second. Then ${log} hours of log must be replayed, at ${rate} times normal speed. How many hours until the database is back?`, answer: a, unit: 'hours', within: 2, work: [`The slowest step decides: ${slow} MB a second`, `${(gb * 1000).toLocaleString('en')} MB / ${slow} = ${fmt(copy)} hours of copying`, `${log} / ${rate} = ${fmt(replay)} hours of replay`, `Together ${fmt(a)} hours, before anyone checks the data`] }
    }) },
]
export const drillById = (id: string) => drills.find(d => d.id === id)
