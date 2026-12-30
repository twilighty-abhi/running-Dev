import { lazy } from 'react'
export interface LabEntry { id: string; title: string; summary: string; part: string; intro: string; assumes: string }
export const labs: LabEntry[] = [
  { id: 'size-this-system', part: 'judgement', title: 'Size this system', summary: 'Pick the parts for a given number of users, and see what breaks, what is wasted and what it costs.',
    intro: 'Choose what to run at each size. The goal is the smallest design that survives, not the most impressive one.',
    assumes: 'Rough numbers to reason with, not quotes. Each daily user makes 100 requests, and peak is five times the average. Capacities, prices and the effort score are round assumptions for an ordinary web app; heavy work per request, strict uptime rules or spiky events all move you up a size early.' },
  { id: 'rollout-planner', part: 'safe-delivery', title: 'Ship it to 20 locations', summary: 'Choose waves and waiting time, then see how far a bad release gets.',
    intro: 'Five of the 20 locations, the circles, run on ARM. Four releases in ten carry a bug, and some bugs take 20 minutes to show. You choose how the release spreads.',
    assumes: 'Bugs split evenly between ones that show in 2 minutes, ones that show in 20, and ones that only affect ARM. Customers report anything you miss after an hour.' },
]
export const views: Record<string, ReturnType<typeof lazy>> = {
  'size-this-system': lazy(() => import('./SizeLab.tsx')),
  'rollout-planner': lazy(() => import('./RolloutLab.tsx')),
}
