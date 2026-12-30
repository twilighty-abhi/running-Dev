import { PER, spend, type Base, type Sim } from './types.ts'

/** A cloud key was pushed to a public repository. Every minute it stays valid, the visitor gets further. */
interface S extends Base { valid: boolean; reach: number; bots: number; backdoor: boolean; closed: boolean; app: 'old' | 'broken' | 'new'; swap: number; clean: number }
function step(s: S) {
  s.t++
  if (s.valid && s.t > -3 * PER) { s.reach = Math.min(100, s.reach + 0.9); s.bots = Math.min(100, s.bots + 1.1); if (s.reach > 45) s.backdoor = true }
  if (!s.valid && s.backdoor && !s.closed) { s.reach = Math.min(100, s.reach + 0.35); s.bots = Math.min(100, s.bots + 0.6) }
  if (!s.valid && (!s.backdoor || s.closed)) s.bots = Math.max(0, s.bots - 4)
  if (s.swap > 0 && --s.swap === 0) s.app = 'new'
  if (s.clean > 0 && --s.clean === 0) s.closed = true
  const works = s.app !== 'broken' && s.reach < 95
  s.burn += spend(works ? 0 : 1)
  s.h.push([s.t, works ? 100 : 0, s.reach, 100])
  s.ok = !s.valid && (!s.backdoor || s.closed) && s.app === 'new' && works ? s.ok + 1 : 0
}
export const leakedKey: Sim<S> = {
  id: 'leaked-key', part: 'security', title: 'The key is on the internet',
  summary: 'A cloud key was pushed to a public repository three minutes ago. New machines are already starting.',
  brief: 'You are on call for Tiffin. An alert says a cloud access key appears in a public commit from three minutes ago. The checkout service uses that same key. In a region you never use, large machines are starting.',
  ask: 'What stops the visitor?',
  causes: ['Deleting the commit', 'Making the repository private', 'Making the key itself stop working', 'Deleting the new machines'], answer: 2,
  clock: 17 * 60 + 52, before: [[0, 'You are paged: credential found in a public commit.'], [-3, 'Commit "quick fix" pushed to a public repository.']],
  start() { const s: S = { t: -5 * PER, h: [], burn: 0, ok: 0, valid: true, reach: 0, bots: 0, backdoor: false, closed: false, app: 'old', swap: 0, clean: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.backdoor && b.backdoor ? 'Audit log: a new user and a second key were created with the leaked key.' : a.app !== 'new' && b.app === 'new' ? 'Checkout runs on its new credential.' : !a.closed && b.closed ? 'The audit log is reviewed, and everything the key created is removed.' : a.reach < 95 && b.reach >= 95 ? 'The visitor has deleted the orders database.' : undefined),
  gauges: s => [{ v: s.h.at(-1)![1] ? 'Yes' : 'No', label: 'Taking orders', tone: s.h.at(-1)![1] ? 'good' : 'bad' }, { v: Math.round(s.reach) + '%', label: 'Of your account explored', tone: s.reach > 40 ? 'bad' : '' }, { v: '$' + Math.round(s.bots * 22).toLocaleString('en'), label: 'An hour, on machines that are not yours', tone: s.bots > 5 ? 'bad' : '' }],
  lines: [{ label: 'Taking orders', kind: 'main' }, { label: 'How far the visitor got', kind: 'bad' }, { label: 'Normal', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'issue', label: 'Give checkout a new credential', off: s => s.swap > 0 || s.app === 'new', run: s => { s.swap = Math.round(1.5 * PER); return 'New credential on its way to checkout. About ninety seconds.' } },
    { id: 'revoke', label: 'Switch the leaked key off', off: s => !s.valid, run: s => { s.valid = false; if (s.app === 'old') { s.app = 'broken'; return 'The key is dead. Checkout was still using it, and has stopped.' } return 'The key is dead, and nothing of yours was using it any more.' } },
    { id: 'audit', label: 'Find and remove what the key created', off: s => s.clean > 0 || s.closed, run: s => { s.clean = 3 * PER; return 'Reading the audit log for that key, in every region. About three minutes.' } },
    { id: 'commit', label: 'Delete the commit and force-push', run: () => 'The commit is gone from your page. Copies were made within seconds, and the key still works.' },
    { id: 'kill', label: 'Delete the strange machines', run: s => { s.bots = Math.max(0, s.bots - 20); return s.valid || (s.backdoor && !s.closed) ? 'Deleted. New ones are starting already.' : 'Deleted.' } },
  ],
  limit: 25,
  expert(s) { if (s.app === 'old' && !s.swap) s.swap = Math.round(1.5 * PER); if (s.app === 'new') s.valid = false; if (!s.valid && s.backdoor && !s.closed && !s.clean) s.clean = 3 * PER },
  win: 'The key is dead, checkout works, and nothing was left behind.',
  explain: [
    'Once a key has been public it is public for ever, so deleting the commit changes nothing. Only switching the key off ends its use. Here checkout depended on it, so the smooth order was: new credential, then switch off the old one.',
    'If the visitor had been moving faster, switching it off at once would be right, even though checkout stops for a minute or two. Then read what the key did. A visitor with enough rights makes a second way in, and that one does not die with the first.',
  ],
  next: 'Next time, ask: why was there a long-lived key at all? Short-lived credentials from workload identity leave nothing worth leaking.',
  lesson: 'security/secrets',
  model: 'The visitor explores at a steady speed and creates a second way in when they are nearly half done. Real ones are often automated and faster.',
}
