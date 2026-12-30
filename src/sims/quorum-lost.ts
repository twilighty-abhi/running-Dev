import { PER, spend, type Base, type Sim } from './types.ts'

/** Three etcd members. Apps keep running without a control plane until something dies. */
interface S extends Base { up: number; members: number; back: number; nodesDown: number; pods: number; restored: boolean; restore: number; boot: number }
function step(s: S) {
  s.t++
  if (s.t === -2 * PER) s.up = 1
  if (s.back > 0 && --s.back === 0) s.up = Math.min(s.members, s.up + 1)
  if (s.boot > 0 && --s.boot === 0) s.pods = Math.max(s.pods, 40)
  if (s.restore > 0 && --s.restore === 0) { s.restored = true; s.up = s.members = 1 }
  const quorum = s.up >= Math.floor(s.members / 2) + 1
  // One pod in fifty dies every minute or so. Without a control plane nothing replaces it.
  if (quorum) s.pods = Math.min(100, s.pods + 3); else if (s.t % 5 === 0) s.pods = Math.max(0, s.pods - 1.2)
  const served = s.boot ? 0 : Math.min(1, s.pods / 75)
  s.burn += spend(1 - served)
  s.h.push([s.t, served * 100, s.pods, 100])
  s.ok = quorum && s.pods >= 98 && !s.boot ? s.ok + 1 : 0
}
export const quorumLost: Sim<S> = {
  id: 'quorum-lost', part: 'clusters', title: 'kubectl does not answer',
  summary: 'Customers notice nothing. The cluster cannot change anything, and pods that die stay dead.',
  brief: 'You are on call for Tiffin. Every kubectl command times out. Orders are still flowing. One of the three control plane machines is being upgraded, and a second one just ran out of disk and stopped.',
  ask: 'Why did everything freeze when one machine was still fine?',
  causes: ['The load balancer points at the wrong machine', 'One of three members cannot form a majority, so etcd refuses changes', 'The API certificate expired', 'The worker machines lost their network'], answer: 1,
  clock: 15 * 60 + 40, before: [[0, 'You are paged: Kubernetes API unavailable.'], [-2, 'Control plane 2: disk full. Control plane 1 is mid-upgrade.']],
  start() { const s: S = { t: -5 * PER, h: [], burn: 0, ok: 0, up: 3, members: 3, back: 0, nodesDown: 0, pods: 100, restored: false, restore: 0, boot: 0 }; while (s.t < 0) { if (s.t === -4 * PER) s.up = 2; step(s) } return s },
  step,
  tell: (a, b) => { const q = (s: S) => s.up >= Math.floor(s.members / 2) + 1; return !a.restored && b.restored ? 'Restored to one member from last night\'s snapshot. Everything changed since then is forgotten.' : !q(a) && q(b) ? 'Majority is back. The cluster starts replacing the pods it lost.' : a.up !== b.up ? 'A control plane machine is back, but there is still no majority.' : a.boot && !b.boot ? 'The workers are back, and nobody tells them what to run.' : undefined },
  gauges: s => { const [, g, p] = s.h.at(-1)!; return [{ v: Math.round(g) + '%', label: 'Orders working', tone: g < 99 ? 'bad' : 'good' }, { v: Math.round(p) + '%', label: 'Pods still running', tone: p < 90 ? 'bad' : '' }, { v: `${s.up} of ${s.members}`, label: 'etcd members alive', tone: s.up >= Math.floor(s.members / 2) + 1 ? '' : 'bad' }] },
  lines: [{ label: 'Orders working', kind: 'main' }, { label: 'Pods still running', kind: 'bad' }, { label: 'Normal', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'disk', label: 'Free disk space on control plane 2 and start it', off: s => s.back > 0 || s.up >= 2 || s.restored, run: s => { s.back = 3 * PER; return 'Clearing old logs and starting etcd. About three minutes.' } },
    { id: 'add', label: 'Add a fourth control plane machine', off: s => s.members > 3 || s.restored, run: () => 'It cannot join. Adding a member is a change, and changes need a majority.' },
    { id: 'boot', label: 'Restart the worker machines', off: s => s.boot > 0, run: s => { s.boot = 3 * PER; s.pods = 10; return 'Every running pod stops. The workers ask the control plane what to run, and nothing answers.' } },
    { id: 'snap', label: 'Rebuild the control plane from last night\'s snapshot', off: s => s.restore > 0 || s.restored, run: s => { s.restore = 12 * PER; return 'Rebuilding. About twelve minutes, and today\'s changes will be gone.' } },
    { id: 'wait', label: 'Do nothing and keep watching the orders', run: () => 'Orders still work. Every pod that dies from now on stays dead.' },
  ],
  limit: 30,
  expert(s) { if (s.up < 2 && !s.back) s.back = 3 * PER },
  win: 'The control plane answers, and every pod is back.',
  explain: [
    'etcd only accepts a change when more than half of its members agree. With three members, two must be alive. The upgrade took one away, the full disk took another, and the last one was healthy and powerless.',
    'Running containers do not need the control plane, so customers saw nothing at first. That is a grace period, not safety. The quick way out is to bring one member back. A restore from a snapshot is for when they are really gone, and it forgets everything since.',
  ],
  next: 'Next time, before taking a member down on purpose, ask: if one more fails now, do I still have a majority?',
  lesson: 'clusters/three-or-five',
  model: 'Three members and a steady trickle of failing pods. A real cluster also stops renewing certificates and leases, so the quiet period ends sooner than you would like.',
}
