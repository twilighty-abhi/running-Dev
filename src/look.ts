/** How the parts of the course look: their object and the leg of the journey they belong to. */
import type { NodeKind } from './types.ts'
export type Kind = Exclude<NodeKind, 'area' | 'text'>
const art: Record<string, Kind> = {
  judgement: 'server', 'safe-delivery': 'pipeline', linux: 'pod', observability: 'monitor', infrastructure: 'repo', kubernetes: 'control', clusters: 'node', databases: 'db', networks: 'switch',
  'designing-for-failure': 'lb', recovery: 'box', security: 'key', cost: 'bill', platforms: 'registry', mlops: 'model', 'model-serving': 'gpu', people: 'people', 'home-lab': 'vm',
}
export const artOf = (part: string): Kind => art[part] ?? 'flag'
/** In the order of the course. Each leg names the first part in it. */
export const legs: { from: string; title: string; about: string }[] = [
  { from: 'judgement', title: 'Find your feet', about: 'Decide what to build, ship it safely, and see what it is doing.' },
  { from: 'infrastructure', title: 'Build the machine', about: 'Clusters, databases and networks, from the inside.' },
  { from: 'designing-for-failure', title: 'Keep it standing', about: 'Failure, disaster, attack, and the bill.' },
  { from: 'platforms', title: 'Serve other teams, and models', about: 'Platforms people choose, and machine learning in production.' },
  { from: 'people', title: 'Make it yours', about: 'The team around it, and the machines on your desk.' },
]
