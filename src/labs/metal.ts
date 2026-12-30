/** Cloud, rented servers or your own machines, for the same steady workload. Yearly dollars. Every price is an assumption shown in the lab. */
export interface Load { cores: number; tb: number; egress: number; busy: number; hours: number; rate: number }
export const P = { cloudCore: 440, cloudTb: 280, cloudEgress: 90, rentCore: 110, rentTb: 60, rentEgress: 2, ownCore: 45, ownTb: 35, ownRack: 14000, ownEgress: 4 }
export function compare(l: Load) {
  // The cloud can follow the load. Rented and owned machines are sized for the peak, plus one spare in four.
  const peak = l.cores / (l.busy / 100), extra = l.hours * 12 * l.rate
  const cloud = { machines: (l.cores / 0.6) * P.cloudCore, storage: l.tb * P.cloudTb, traffic: l.egress * 12 * P.cloudEgress, people: 0 }
  const rent = { machines: peak * 1.25 * P.rentCore, storage: l.tb * 2 * P.rentTb, traffic: l.egress * 12 * P.rentEgress, people: extra * 0.6 }
  const own = { machines: peak * 1.25 * P.ownCore + P.ownRack, storage: l.tb * 2 * P.ownTb, traffic: l.egress * 12 * P.ownEgress, people: extra }
  const sum = (x: typeof cloud) => Math.round(x.machines + x.storage + x.traffic + x.people)
  return { cloud: { ...cloud, total: sum(cloud) }, rent: { ...rent, total: sum(rent) }, own: { ...own, total: sum(own) } }
}
