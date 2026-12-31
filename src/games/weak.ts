/** Weak link: find the one box whose loss stops all orders. */
import type { Scene, SceneNode } from '../types.ts'
export interface Weak { t: string; ask: string; from: string; to: string[]; scene: Scene; why: string }
const me: SceneNode = { k: 'people', at: [1, 7], n: 'Customers' }
export const weak: Weak[] = [
  { t: 'Two of everything, nearly', ask: 'Which one stops all orders when it dies?', from: 'u', to: ['db', 'd2'], why: 'Two app servers behind one load balancer. Every request goes through that one box.',
    scene: { nodes: { u: me, lb: { k: 'lb', at: [4, 7], n: 'Load balancer' }, a: { k: 'server', at: [7, 4.5], n: 'App 1' }, b: { k: 'server', at: [7, 9.5], n: 'App 2' }, db: { k: 'db', at: [10, 4.5], n: 'Database 1' }, d2: { k: 'db', at: [10, 9.5], n: 'Database 2' } }, links: [['u', 'lb'], ['lb', 'a'], ['lb', 'b'], ['a', 'db'], ['b', 'db'], ['a', 'd2'], ['b', 'd2']] } },
  { t: 'Doubled again', ask: 'The balancers are doubled now. What is left?', from: 'u', to: ['db', 'd2'], why: 'Both apps ask one shared login service before they do anything. Two of everything around it does not help.',
    scene: { nodes: { u: me, l1: { k: 'lb', at: [3.5, 4.5], n: 'Balancer 1' }, l2: { k: 'lb', at: [3.5, 9.5], n: 'Balancer 2' }, a: { k: 'server', at: [6, 4.5], n: 'App 1' }, b: { k: 'server', at: [6, 9.5], n: 'App 2' }, au: { k: 'key', at: [8.5, 7], n: 'Login service' }, db: { k: 'db', at: [11, 4.5], n: 'Database 1' }, d2: { k: 'db', at: [11, 9.5], n: 'Database 2' } }, links: [['u', 'l1'], ['u', 'l2'], ['l1', 'a'], ['l2', 'b'], ['l1', 'b'], ['l2', 'a'], ['a', 'au'], ['b', 'au'], ['au', 'db'], ['au', 'd2']] } },
  { t: 'Two regions', ask: 'Two full copies, far apart. Which part do they share?', from: 'u', to: ['da', 'db'], why: 'If the name does not resolve, nobody finds either region. DNS sits in front of everything you doubled.',
    scene: { nodes: { u: me, dns: { k: 'dns', at: [3.8, 7], n: 'DNS' }, la: { k: 'lb', at: [6.3, 4], n: 'Balancer, east' }, lb: { k: 'lb', at: [6.3, 10], n: 'Balancer, west' }, a: { k: 'server', at: [8.8, 4], n: 'App, east' }, b: { k: 'server', at: [8.8, 10], n: 'App, west' }, da: { k: 'db', at: [11.3, 4], n: 'Data, east' }, db: { k: 'db', at: [11.3, 10], n: 'Data, west' } }, links: [['u', 'dns'], ['dns', 'la'], ['dns', 'lb'], ['la', 'a'], ['lb', 'b'], ['a', 'da'], ['b', 'db']] } },
  { t: 'Zones on paper', ask: 'Three zones, three databases. What ties them together?', from: 'u', to: ['p1', 'p2'], why: 'Private machines in every zone reach the payment providers through one gateway. When it goes, no zone can take a payment.',
    scene: { nodes: { u: me, l1: { k: 'lb', at: [3.5, 4], n: 'Balancer 1' }, l2: { k: 'lb', at: [3.5, 10], n: 'Balancer 2' }, a: { k: 'server', at: [6, 3], n: 'App, zone A' }, b: { k: 'server', at: [6, 7], n: 'App, zone B' }, c: { k: 'server', at: [6, 11], n: 'App, zone C' }, g: { k: 'gate', at: [8.5, 7], n: 'NAT gateway' }, p1: { k: 'bill', at: [11, 4], n: 'Payments 1' }, p2: { k: 'bill', at: [11, 10], n: 'Payments 2' } }, links: [['u', 'l1'], ['u', 'l2'], ['l1', 'a'], ['l1', 'b'], ['l2', 'b'], ['l2', 'c'], ['a', 'g'], ['b', 'g'], ['c', 'g'], ['g', 'p1'], ['g', 'p2']] } },
  { t: 'The path of an order', ask: 'The databases are doubled, and so are the apps. What must every order pass?', from: 'u', to: ['d1', 'd2'], why: 'Orders go into one queue before a worker saves them. If the queue is gone, no order is saved, however many workers wait behind it.',
    scene: { nodes: { u: me, a: { k: 'server', at: [3.8, 4], n: 'App 1' }, b: { k: 'server', at: [3.8, 10], n: 'App 2' }, c: { k: 'cache', at: [6.2, 2.5], n: 'Menu cache' }, q: { k: 'queue', at: [6.4, 7], n: 'Order queue' }, w1: { k: 'pod', at: [9, 4], n: 'Worker 1' }, w2: { k: 'pod', at: [9, 10], n: 'Worker 2' }, d1: { k: 'db', at: [11.4, 4], n: 'Database 1' }, d2: { k: 'db', at: [11.4, 10], n: 'Database 2' } }, links: [['u', 'a'], ['u', 'b'], ['a', 'c'], ['a', 'q'], ['b', 'q'], ['q', 'w1'], ['q', 'w2'], ['w1', 'd1'], ['w2', 'd2'], ['w1', 'd2'], ['w2', 'd1']] } },
]
/** Can customers still reach a goal when `gone` is down? */
export function reaches(w: Weak, gone?: string) {
  const seen = new Set([w.from]), go = [w.from]
  while (go.length) { const at = go.pop()!; for (const [a, b] of w.scene.links!) if (a === at && b !== gone && !seen.has(b)) { seen.add(b); go.push(b) } }
  return w.to.some(t => seen.has(t))
}
export const answerOf = (w: Weak) => Object.keys(w.scene.nodes).find(n => n !== w.from && !reaches(w, n))!
