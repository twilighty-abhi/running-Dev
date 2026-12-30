/** "Size this system": rough capacity, cost and risk for a set of choices. Every constant is an assumption, listed in the lab. */
export interface Design { app: 'one' | 'two' | 'fleet' | 'k8s'; db: 'same' | 'managed' | 'standby' | 'replicas' | 'sharded'; extras: string[] }
export const USERS = [100, 1000, 10000, 100000, 1000000] as const
export const APP = {
  one: { name: 'One server', cap: 400, cost: 20, work: 1, note: 'A deploy or a crash is downtime' },
  two: { name: 'Two servers and a load balancer', cap: 800, cost: 120, work: 2, note: 'Survives losing one, deploys without downtime' },
  fleet: { name: 'Autoscaled fleet', cap: 20000, cost: 600, work: 5, note: 'Grows with traffic, needs images and health checks you trust' },
  k8s: { name: 'Kubernetes, many services', cap: 40000, cost: 1500, work: 13, note: 'Pays off with many teams and services, and someone who owns it' },
} as const
export const DB = {
  same: { name: 'Database on the app server', cap: 150, cost: 0, work: 1, note: 'Fine while one machine is the plan' },
  managed: { name: 'One managed database', cap: 1500, cost: 130, work: 1, note: 'Backups and recovery to a point in time come with it' },
  standby: { name: 'Managed, with a standby', cap: 1500, cost: 280, work: 2, note: 'Survives losing a machine or a zone' },
  replicas: { name: 'Bigger primary, standby and replicas', cap: 12000, cost: 3500, work: 5, note: 'Reads scale, but replicas lag' },
  sharded: { name: 'Sharded', cap: 60000, cost: 12000, work: 13, note: 'Every query and migration gets harder, for good' },
} as const
export const EXTRA = {
  backups: { name: 'Tested backups', cost: 5, work: 1 }, cdn: { name: 'CDN for static files', cost: 20, work: 1 }, cache: { name: 'Redis cache', cost: 60, work: 2 }, kafka: { name: 'Kafka', cost: 700, work: 8 },
  mesh: { name: 'Service mesh', cost: 200, work: 8 }, region: { name: 'Second region, live', cost: 0, work: 13 }, slo: { name: 'SLO, tracing and an on-call rota', cost: 150, work: 2 },
} as const
export const peak = (u: number) => u * 0.0058
export function judge(users: number, d: Design) {
  const has = (x: string) => d.extras.includes(x), rps = peak(users), app = APP[d.app], db = DB[d.db]
  const dbLoad = rps * (has('cdn') ? 0.8 : 1) * (has('cache') ? 0.5 : 1)
  // Bigger fleets cost more as they are used; the base price covers a small one.
  let cost = app.cost + db.cost + Math.max(0, rps - 400) * 0.5 + d.extras.reduce((a, x) => a + EXTRA[x as keyof typeof EXTRA].cost, 0)
  if (has('region')) cost *= 2.2
  const work = app.work + db.work + d.extras.reduce((a, x) => a + EXTRA[x as keyof typeof EXTRA].work, 0)
  const appUse = rps / app.cap, dbUse = dbLoad / db.cap
  const over: string[] = [], risk: string[] = [], waste: string[] = []
  if (d.db === 'same' && d.app !== 'one') over.push('The database cannot live on the app server once there is more than one app server.')
  if (appUse > 0.6) over.push(`The app servers would be ${Math.round(appUse * 100)}% busy at peak.`)
  if (dbUse > 0.6) over.push(`The database would be ${Math.round(dbUse * 100)}% busy at peak.`)
  if (!has('backups') && (d.db === 'same')) risk.push('One bad command loses everything. No backup has been tested.')
  else if (!has('backups')) risk.push('The provider takes backups, but nobody has ever restored one.')
  if (users >= 10000 && d.app === 'one') risk.push('Every deploy and every crash is an outage that thousands of people notice.')
  if (users >= 10000 && ['same', 'managed'].includes(d.db)) risk.push('Losing the database machine means hours down while you restore.')
  if (users >= 10000 && !has('slo')) risk.push('Customers will tell you about problems before your alerts do.')
  if (users >= 1000 && !has('cdn')) waste.push('App servers are busy sending images that a CDN would send for less.')
  if (users < 1000000 && d.app === 'k8s') waste.push('Kubernetes with many services, for traffic that a few servers can handle.')
  if (users < 100000 && d.app === 'fleet') waste.push('Autoscaling for a load that two servers carry.')
  if (users < 1000 && d.app === 'two') waste.push('A second server before anyone would notice the first one restarting.')
  if (dbUse < 0.05 && ['replicas', 'sharded'].includes(d.db)) waste.push(`${d.db === 'sharded' ? 'Sharding' : 'Replicas'} for a database that would be ${Math.max(1, Math.round(dbUse * 100))}% busy.`)
  if (users < 10000 && d.db === 'standby') waste.push('A standby is cheap insurance, but a tested restore may be enough at this size.')
  if (has('kafka') && users < 1000000) waste.push('Kafka, when a table in Postgres can hold this many jobs.')
  if (has('mesh') && d.app !== 'k8s') waste.push('A service mesh with nothing to mesh.')
  if (has('region') && users < 1000000) waste.push('A second live region doubles the bill and gives you conflicting writes to solve.')
  if (has('cache') && dbLoad * 2 < db.cap * 0.3) waste.push('A cache in front of a database that is not busy, and one more thing that can be stale.')
  const people = work <= 4 ? 'Part of one person\'s week' : work <= 10 ? 'One or two people' : work <= 20 ? 'A small team' : 'A platform team'
  const verdict = over.length ? 'It falls over at peak' : risk.length > 1 ? 'It works until something breaks' : waste.length > 1 ? 'It works, and you pay for things you do not need' : 'This fits'
  return { rps, appUse, dbUse, cost: Math.round(cost), work, people, over, risk, waste, verdict, fits: verdict === 'This fits' }
}
