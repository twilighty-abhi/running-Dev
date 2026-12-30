/** One month's invoice for a fictional company. Some lines hide waste, some only look wasteful. Investigating one costs time. */
export interface Line { id: string; name: string; cost: number; hours: number; saves: number; found: string; risk?: string }
export const LINES: Line[] = [
  { id: 'nat', name: 'NAT gateway, data processing', cost: 3100, hours: 3, saves: 2700, found: 'Servers in private subnets pull images and backups from object storage through the NAT gateway, and pay for every gigabyte. A gateway endpoint for storage carries the same traffic for free.' },
  { id: 'logs', name: 'Log ingestion', cost: 4200, hours: 4, saves: 3000, found: 'One service logs every request body at debug level. Nobody has searched those lines in 90 days.' },
  { id: 'app', name: 'App servers, on demand', cost: 5200, hours: 12, saves: 1500, found: 'They peak at 35% busy. One size smaller still leaves room for lunch. Test it on one server first.' },
  { id: 'stage', name: 'Staging and test environments', cost: 3600, hours: 4, saves: 2300, found: 'Everything runs all night and all weekend. People use it 50 hours a week out of 168.' },
  { id: 'db', name: 'Database, primary', cost: 2900, hours: 20, saves: 300, found: 'It is 55% busy at peak. The right size for a thing that everything depends on.' },
  { id: 'standby', name: 'Database, standby', cost: 2900, hours: 6, saves: 0, found: 'It looks idle because that is its job. It is what makes a dead machine a two-minute event.', risk: 'Without the standby, one failed machine means hours of restoring.' },
  { id: 'snap', name: 'Disk snapshots', cost: 1900, hours: 2, saves: 1600, found: 'Daily snapshots of servers that were deleted two years ago. No rule ever expires them.' },
  { id: 'bak', name: 'Backup copies in a second account', cost: 700, hours: 3, saves: 0, found: 'The only copy that survives a stolen key or a bad script in the main account.', risk: 'Now one leaked key can delete the data and every copy of it.' },
  { id: 'cdn', name: 'CDN', cost: 1400, hours: 8, saves: 200, found: 'It hits 94% of the time and keeps far more expensive traffic away from your servers.' },
  { id: 'old', name: 'Managed Kubernetes, extended support', cost: 1310, hours: 16, saves: 1090, found: 'Three clusters are on a version past its standard support, which costs six times the normal control plane fee. An upgrade ends it, and you owed yourself that upgrade anyway.' },
  { id: 'ip', name: 'Public IPv4 addresses', cost: 290, hours: 5, saves: 150, found: 'Eighty addresses at $3.65 a month each, forty of them attached to nothing.' },
  { id: 'gpu', name: 'GPU notebook servers', cost: 3800, hours: 2, saves: 3300, found: 'Four machines, left running since a demo in March. Used for two hours last week.' },
]
export const TOTAL = LINES.reduce((a, l) => a + l.cost, 0)
export const WEEK = 30 // hours you can spend looking
export function score(picked: string[]) {
  const l = LINES.filter(x => picked.includes(x.id)), hours = l.reduce((a, x) => a + x.hours, 0), saves = l.reduce((a, x) => a + x.saves, 0)
  return { hours, saves, left: WEEK - hours }
}
/** The most that 30 hours can save. */
export function bestPlan() {
  let best = { saves: 0, ids: [] as string[] }
  for (let m = 0; m < 1 << LINES.length; m++) { let h = 0, s = 0; for (let i = 0; i < LINES.length; i++) if (m & (1 << i)) { h += LINES[i].hours; s += LINES[i].saves } if (h <= WEEK && s > best.saves) best = { saves: s, ids: LINES.filter((_, i) => m & (1 << i)).map(l => l.id) } }
  return best
}
