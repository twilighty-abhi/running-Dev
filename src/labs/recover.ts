/** Recovery strategies against different disasters. RTO and RPO in minutes; Infinity means it does not help. */
export type Plan = 'none' | 'restore' | 'pilot' | 'warm' | 'active'
export const PLANS: Record<Plan, { name: string; cost: number; work: string }> = {
  none: { name: 'Backups in the same account', cost: 3, work: 'Nothing to practise' }, restore: { name: 'Backups elsewhere, rebuild from code', cost: 6, work: 'A restore drill every quarter' }, pilot: { name: 'Pilot light: live data copy, servers off', cost: 18, work: 'Start it up twice a year' }, warm: { name: 'Warm standby: a small copy, running', cost: 45, work: 'Send it traffic every month' }, active: { name: 'Two live regions', cost: 115, work: 'It is part of every day, and every design' },
}
export type Threat = 'machine' | 'region' | 'delete' | 'thief' | 'provider'
export const THREATS: Record<Threat, string> = { machine: 'A server or zone fails', region: 'The region is gone for a day', delete: 'A script deletes the orders table', thief: 'A stolen key wipes the account', provider: 'The provider suspends your account' }
const X = Infinity, H = 60
type R = [rto: number, rpo: number]
const BASE: Record<Plan, Record<Threat, R>> = {
  none: { machine: [2, 0], region: [24 * H, 24 * H], delete: [5 * H, 24 * H], thief: [X, X], provider: [X, X] },
  restore: { machine: [2, 0], region: [8 * H, H], delete: [5 * H, H], thief: [12 * H, H], provider: [48 * H, H] },
  pilot: { machine: [2, 0], region: [H, 1], delete: [5 * H, 24 * H], thief: [X, X], provider: [X, X] },
  warm: { machine: [2, 0], region: [15, 1], delete: [5 * H, 24 * H], thief: [X, X], provider: [X, X] },
  active: { machine: [1, 0], region: [2, 1], delete: [5 * H, 24 * H], thief: [X, X], provider: [X, X] },
}
/** separate: backups in another account and provider. pitr: recovery to any minute. */
export function outcome(p: Plan, t: Threat, separate: boolean, pitr: boolean): R {
  let [rto, rpo] = BASE[p][t]
  if ((t === 'thief' || t === 'provider') && (separate || p === 'restore')) { rto = t === 'thief' ? 12 * H : 48 * H; rpo = H }
  if (t === 'delete' && pitr) { rto = 3 * H; rpo = 5 }
  else if (t === 'delete' && (separate || p === 'restore')) rpo = H
  if (t === 'region' && p === 'none' && separate) { rto = 12 * H; rpo = H }
  return [rto, rpo]
}
export const price = (p: Plan, separate: boolean, pitr: boolean) => PLANS[p].cost + (separate && p !== 'restore' ? 3 : 0) + (pitr ? 2 : 0)
