/** A service template over two years. 40 teams, one platform team of three. */
export interface Path { force: boolean; hatch: boolean; update: 'copy' | 'prs' | 'shared'; scope: 'small' | 'whole'; day2: boolean }
export function simulate(p: Path) {
  const teams = 40, rows: { month: number; on: number; drift: number; load: number }[] = []
  let on = 2, drift = 0
  for (let m = 1; m <= 24; m++) {
    // People adopt what saves them time, and hear about it from each other. A mandate is fast and shallow.
    const good = (p.day2 ? 1 : 0.45) * (p.scope === 'whole' ? 0.8 : 1) * (p.hatch ? 1 : 0.7) * (drift > 0.6 ? 0.6 : 1), pull = 0.02 + 0.2 * (on / teams)
    const target = p.force ? teams : teams * Math.min(0.95, good)
    on += p.force ? Math.min(6, target - on) : Math.max(-0.4, pull * (target - on))
    // Drift: the share of services that no longer match the template.
    const slip = p.update === 'copy' ? 0.075 : p.update === 'prs' ? 0.02 : 0.004
    drift = Math.min(1, drift + slip * (1 - drift) * (p.hatch ? 1 : 1.25))
    // Questions, broken updates and exceptions that land on the platform team, in days a month.
    const load = on * (0.25 + drift * 0.9) + (p.update === 'shared' ? on * 0.35 : p.update === 'prs' ? on * 0.12 : 0) + (p.force && !p.hatch ? on * 0.5 : 0) + (p.scope === 'whole' ? 12 : 3) + (p.day2 ? 4 : on * 0.3)
    rows.push({ month: m, on, drift, load })
  }
  const last = rows.at(-1)!, room = 45 // days a month three people have for this, after their own building work
  const happy = p.force && !p.hatch ? 0.3 : p.force ? 0.5 : 0.8
  return { rows, on: Math.round(last.on), drift: last.drift, load: last.load, room, swamped: rows.find(r => r.load > room)?.month, happy }
}
