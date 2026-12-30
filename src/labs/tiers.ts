/** Home lab tiers. Money is rounded and dated: late 2026, used or street prices. India prices are rounded from local listings, not converted. */
export type Goal = 'k8s' | 'linux' | 'ha' | 'data' | 'net' | 'public' | 'gpu' | 'iron'
export const GOALS: Record<Goal, string> = {
  k8s: 'Kubernetes, GitOps and delivery', linux: 'Linux and running servers', ha: 'High availability: kill a machine and survive', data: 'Storage, backups and restores', net: 'Networks: VLANs, firewalls, DNS', public: 'Public services, two sites, failover', gpu: 'Serving models on a GPU', iron: 'Server hardware and remote management',
}
export interface Tier { id: number; name: string; usd: number; inr: number; watts: number; noise: string; teaches: Goal[]; gap: string; buy: string; slug: string }
export const TIERS: Tier[] = [
  { id: 0, name: 'The laptop you have', usd: 0, inr: 0, watts: 0, noise: 'Silent', teaches: ['k8s'], gap: 'Real failure: everything shares one machine', buy: 'Nothing to buy. Run kind or k3d on Docker', slug: 'start-with-your-laptop' },
  { id: 1, name: 'An old laptop or PC', usd: 50, inr: 4000, watts: 20, noise: 'Low', teaches: ['k8s', 'linux'], gap: 'More than one machine', buy: 'An SSD and memory for something in a drawer', slug: 'an-old-machine' },
  { id: 2, name: 'One used mini PC', usd: 150, inr: 20000, watts: 15, noise: 'Very low', teaches: ['k8s', 'linux'], gap: 'Losing a whole machine', buy: 'A used one-litre office PC with 16 GB or more already fitted', slug: 'one-mini-pc' },
  { id: 3, name: 'Three small machines', usd: 450, inr: 70000, watts: 40, noise: 'Low', teaches: ['k8s', 'linux', 'ha'], gap: 'Losing the network or the site', buy: 'Three used mini PCs and a small switch', slug: 'three-nodes' },
  { id: 4, name: 'Storage and a real network', usd: 1500, inr: 150000, watts: 150, noise: 'Medium', teaches: ['k8s', 'linux', 'ha', 'data', 'net'], gap: 'A second site', buy: 'Three machines, a NAS, a managed switch, a router you control and a UPS', slug: 'storage-and-network' },
  { id: 5, name: 'Add a GPU', usd: 900, inr: 90000, watts: 150, noise: 'Medium to loud', teaches: ['linux', 'gpu'], gap: 'More than one GPU', buy: 'A desktop with a used 12 GB card', slug: 'gpu-lab' },
  { id: 6, name: 'A rack', usd: 2000, inr: 200000, watts: 500, noise: 'Loud', teaches: ['k8s', 'linux', 'ha', 'data', 'net', 'iron'], gap: 'Peace and quiet', buy: 'Used servers, a small rack, and somewhere far from people', slug: 'racks' },
]
/** kWh in a month of running all day. */
export const kwh = (watts: number, hours = 24) => (watts * hours * 30.4) / 1000
export function advise(budget: number, inr: boolean, goals: Goal[]) {
  const price = (t: Tier) => (inr ? t.inr : t.usd), own = goals.filter(g => g !== 'public')
  const can = TIERS.filter(t => price(t) <= budget)
  // Cover the most goals; when equal, take the cheapest.
  const score = (t: Tier) => own.filter(g => t.teaches.includes(g)).length
  const best = can.reduce((a, t) => (score(t) > score(a) || (score(t) === score(a) && price(t) < price(a)) ? t : a), can[0])
  const missing = own.filter(g => !best.teaches.includes(g))
  const extra: string[] = []
  if (goals.includes('public')) extra.push('Join a small rented server, for a few dollars a month. It gives you a public address, a second site and something to fail over to.')
  if (missing.includes('gpu')) extra.push('For models: run a small one on the CPU first, then rent a GPU by the hour. For occasional learning that is far cheaper than owning one.')
  if (missing.includes('iron')) extra.push('For server hardware: rent a bare metal machine for a month before you buy a rack.')
  if (missing.includes('ha')) extra.push('For high availability: practise with virtual machines or kind now. The commands are the same. Only the surprise is missing.')
  if (missing.includes('data') || missing.includes('net')) extra.push('For storage and networks: rehearse restores and firewall rules between virtual machines. Buy the hardware when a rehearsal stops teaching you anything.')
  return { best, missing, extra }
}
