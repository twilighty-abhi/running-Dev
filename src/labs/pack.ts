/** Packing pods onto nodes by what they request, while what they use is something else. CPU in cores, memory in GiB. */
export const NODE = { cpu: 8, mem: 32, price: 280 }
export const APPS = [
  { name: 'web', n: 12, use: { cpu: 0.4, mem: 1.2 } }, { name: 'orders', n: 6, use: { cpu: 0.7, mem: 2 } }, { name: 'search', n: 4, use: { cpu: 1.2, mem: 6 } }, { name: 'jobs', n: 8, use: { cpu: 0.3, mem: 0.8 } },
]
export interface Pod { app: string; cpu: number; mem: number; use: { cpu: number; mem: number } }
export interface Node { pods: Pod[] }
/** factor: what teams request, as a multiple of what they use. First fit, largest first. */
export function pack(factor: number, spare: boolean) {
  const pods: Pod[] = APPS.flatMap(a => Array.from({ length: a.n }, () => ({ app: a.name, cpu: a.use.cpu * factor, mem: a.use.mem * factor, use: a.use }))).sort((a, b) => b.mem / NODE.mem + b.cpu / NODE.cpu - a.mem / NODE.mem - a.cpu / NODE.cpu)
  const nodes: Node[] = [], stuck: Pod[] = []
  const sum = (n: Node, k: 'cpu' | 'mem') => n.pods.reduce((a, p) => a + p[k], 0)
  for (const p of pods) {
    if (p.cpu > NODE.cpu || p.mem > NODE.mem) { stuck.push(p); continue }
    let n = nodes.find(x => sum(x, 'cpu') + p.cpu <= NODE.cpu + 1e-9 && sum(x, 'mem') + p.mem <= NODE.mem + 1e-9)
    if (!n) nodes.push((n = { pods: [] }))
    n.pods.push(p)
  }
  if (spare) nodes.push({ pods: [] })
  const used = (k: 'cpu' | 'mem') => nodes.reduce((a, n) => a + n.pods.reduce((s, p) => s + p.use[k], 0), 0) / (nodes.length * NODE[k])
  // Lunch: every pod uses 1.6 times its normal CPU and 1.25 times its normal memory.
  const hot = nodes.filter(n => n.pods.reduce((a, p) => a + p.use.mem * 1.25, 0) > NODE.mem).length, slow = nodes.filter(n => n.pods.reduce((a, p) => a + p.use.cpu * 1.6, 0) > NODE.cpu).length
  const asked = (k: 'cpu' | 'mem') => nodes.reduce((a, n) => a + sum(n, k), 0) / (nodes.length * NODE[k])
  return { nodes, stuck, cpu: used('cpu'), mem: used('mem'), askedCpu: asked('cpu'), askedMem: asked('mem'), cost: nodes.length * NODE.price, hot, slow }
}
/** Lose the fullest node: which of its pods find no room by request on the others? */
export function lose(r: ReturnType<typeof pack>) {
  const nodes = r.nodes.map(n => ({ pods: [...n.pods] })).sort((a, b) => b.pods.length - a.pods.length), gone = nodes.shift()!, left: Pod[] = []
  for (const p of gone.pods) { const n = nodes.find(x => x.pods.reduce((a, q) => a + q.cpu, 0) + p.cpu <= NODE.cpu + 1e-9 && x.pods.reduce((a, q) => a + q.mem, 0) + p.mem <= NODE.mem + 1e-9); if (n) n.pods.push(p); else left.push(p) }
  return { moved: gone.pods.length - left.length, pending: left.length }
}
