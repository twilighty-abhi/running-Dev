/** Fit them in: place every pod on the machines you have. */
export interface Pod { id: string; app: string; cpu: number; mem: number }
export interface Level { story: string; nodes: { cpu: number; mem: number }[]; pods: Pod[]; apart?: string; why: string }
const pods = (...x: [string, number, number, number?][]): Pod[] => x.flatMap(([app, cpu, mem, n = 1]) => Array.from({ length: n }, (_, i) => ({ id: `${app}-${i + 1}`, app, cpu, mem })))
const N = (n: number, cpu = 8, mem = 16) => Array.from({ length: n }, () => ({ cpu, mem }))
export const levels: Level[] = [
  { story: 'Two machines, five pods. Both processor and memory count.', nodes: N(2), pods: pods(['search', 2, 10], ['web', 2, 4, 2], ['orders', 4, 4], ['jobs', 6, 6]), why: 'A machine is full when either processor or memory runs out. The other half is then paid for and useless.' },
  { story: 'Three machines. There is not much room to waste.', nodes: N(3), pods: pods(['cache', 1, 12, 2], ['video', 7, 2, 2], ['web', 2, 5, 3], ['jobs', 2, 1]), why: 'Pods that need much memory fit beside pods that need much processor. A mixed cluster packs better than one with a single kind of work.' },
  { story: 'The two copies of orders must not share a machine.', nodes: N(3), apart: 'orders', pods: pods(['orders', 4, 6, 2], ['search', 4, 10, 2], ['web', 2, 3, 3], ['jobs', 2, 6]), why: 'Keeping copies apart costs room, and it is why one dead machine does not take orders down.' },
  { story: 'Three machines, and one of them is large.', nodes: [{ cpu: 16, mem: 32 }, ...N(2)], pods: pods(['model', 6, 22], ['orders', 4, 6, 2], ['cache', 1, 6], ['web', 3, 4, 2], ['search', 4, 7], ['jobs', 6, 5]), why: 'The largest pod decides the size of machine you need. Place it first, then fill the gaps with small ones.' },
  { story: 'Four machines, almost no slack, and three copies of web that must stay apart.', nodes: N(4), apart: 'web', pods: pods(['cache', 2, 12, 2], ['web', 3, 4, 3], ['jobs', 3, 2, 2], ['orders', 5, 12, 2]), why: 'This cluster has no room to lose a machine. That is what a high utilisation number hides: it looks efficient until the first failure.' },
]
export type Place = Record<string, number>
export const used = (l: Level, p: Place, n: number) => l.pods.filter(x => p[x.id] === n).reduce((a, x) => ({ cpu: a.cpu + x.cpu, mem: a.mem + x.mem }), { cpu: 0, mem: 0 })
/** Why a pod cannot go on a machine, or undefined when it can. */
export function refuse(l: Level, p: Place, pod: Pod, n: number): string | undefined {
  const u = used(l, p, n), c = l.nodes[n]
  if (l.apart === pod.app && l.pods.some(x => x.app === pod.app && x.id !== pod.id && p[x.id] === n)) return `Machine ${n + 1} already runs a copy of ${pod.app}.`
  if (u.cpu + pod.cpu > c.cpu) return `Machine ${n + 1} has ${c.cpu - u.cpu} processors left, and ${pod.app} asks for ${pod.cpu}.`
  if (u.mem + pod.mem > c.mem) return `Machine ${n + 1} has ${c.mem - u.mem} GB left, and ${pod.app} asks for ${pod.mem}.`
}
export function solve(l: Level): Place | undefined {
  const todo = [...l.pods].sort((a, b) => b.mem + b.cpu * 2 - a.mem - a.cpu * 2)
  const go = (i: number, p: Place): Place | undefined => {
    if (i === todo.length) return p
    for (let n = 0; n < l.nodes.length; n++) if (!refuse(l, p, todo[i], n)) { const r = go(i + 1, { ...p, [todo[i].id]: n }); if (r) return r }
  }
  return go(0, {})
}
/** Puts each pod, in the order listed, on the first machine with room. */
export function firstFit(l: Level) { let p: Place = {}; for (const x of l.pods) { const n = l.nodes.findIndex((_, i) => !refuse(l, p, x, i)); if (n < 0) return; p = { ...p, [x.id]: n } } return p }
