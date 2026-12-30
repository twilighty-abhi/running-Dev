/** Which members of an etcd cluster are alive, and what still works. */
export interface Member { id: number; zone: number; up: boolean }
export const layout = (n: number, zones: number): Member[] => Array.from({ length: n }, (_, id) => ({ id, zone: id % zones, up: true }))
export const majority = (n: number) => Math.floor(n / 2) + 1
export function state(m: Member[]) {
  const up = m.filter(x => x.up).length, need = majority(m.length), writes = up >= need
  return { up, need, writes, spare: up - need, tolerates: m.length - need }
}
/** Zones whose loss, on its own, stops writes in a healthy cluster of this shape. */
export const fatalZones = (n: number, zones: number) => Array.from({ length: zones }, (_, z) => z).filter(z => layout(n, zones).filter(m => m.zone !== z).length < majority(n))
