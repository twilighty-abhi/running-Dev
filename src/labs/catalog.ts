import { lazy } from 'react'
export interface LabEntry { id: string; title: string; summary: string; part: string; intro: string; assumes: string }
export const labs: LabEntry[] = [
  { id: 'size-this-system', part: 'judgement', title: 'Size this system', summary: 'Pick the parts for a given number of users, and see what breaks, what is wasted and what it costs.',
    intro: 'Choose what to run at each size. The goal is the smallest design that survives, not the most impressive one.',
    assumes: 'Rough numbers to reason with, not quotes. Each daily user makes 100 requests, and peak is five times the average. Capacities, prices and the effort score are round assumptions for an ordinary web app; heavy work per request, strict uptime rules or spiky events all move you up a size early.' },
  { id: 'rollout-planner', part: 'safe-delivery', title: 'Ship it to 20 locations', summary: 'Choose waves and waiting time, then see how far a bad release gets.',
    intro: 'Five of the 20 locations, the circles, run on ARM. Four releases in ten carry a bug, and some bugs take 20 minutes to show. You choose how the release spreads.',
    assumes: 'Bugs split evenly between ones that show in 2 minutes, ones that show in 20, and ones that only affect ARM. Customers report anything you miss after an hour.' },
  { id: 'quorum', part: 'clusters', title: 'How many can you lose?', summary: 'Build a control plane, spread it over zones, and pull the plug.',
    intro: 'Kubernetes keeps its memory in etcd, and etcd only accepts a change when more than half of its members agree. Choose how many, choose where, then switch some off.',
    assumes: 'Stacked etcd, one member per control plane machine, spread evenly over the zones. Real clusters also need the surviving machines to reach each other and to keep up.' },
  { id: 'burn-rate', part: 'observability', title: 'Should this wake someone?', summary: 'Shape an incident and see which burn-rate alerts fire, how fast, and what it cost by then.',
    intro: 'Set how bad it is and for how long. The alerts watch how fast the error budget is being spent.',
    assumes: 'Steady traffic, a constant error rate during the trouble and none before it. Windows and burn rates are the starting values from the Google SRE Workbook for a 30-day target. The rates do not change with the target, so with 99% the fastest rule needs 14.4% of requests to fail.' },
  { id: 'queueing', part: 'observability', title: 'Why 90% busy hurts', summary: 'Push a service towards its limit and watch the waiting explode before the machine is full.',
    intro: 'Each request needs about 100 ms of work. Change how much arrives, how uneven it is, and what happens to the line.',
    assumes: 'Random arrivals at a steady average rate, workers that share one line, and clients that wait for ever. 20,000 requests per setting, always from the same seed. Real traffic is burstier, so real systems hit the steep part earlier.' },
  { id: 'packing', part: 'kubernetes', title: 'Paid for and empty', summary: 'Requests decide how pods pack and what you pay. Find the level that survives lunch.',
    intro: 'Thirty pods from four teams share a cluster. Nodes have 8 cores and 32 GiB.',
    assumes: 'Pods are placed largest first on the first node with room, which is tidier than a real scheduler. System pods and reserved capacity are left out. Lunch means 1.6 times the CPU and 1.25 times the memory. The node price is a round number.' },
]
export const views: Record<string, ReturnType<typeof lazy>> = {
  'size-this-system': lazy(() => import('./SizeLab.tsx')),
  'rollout-planner': lazy(() => import('./RolloutLab.tsx')),
  quorum: lazy(() => import('./QuorumLab.tsx')),
  'burn-rate': lazy(() => import('./BurnLab.tsx')),
  queueing: lazy(() => import('./QueueLab.tsx')),
  packing: lazy(() => import('./PackLab.tsx')),
}
