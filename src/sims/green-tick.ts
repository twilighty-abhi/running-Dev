import { PER, spend, type Base, type Sim } from './types.ts'

const EVERY = 4 * PER
interface S extends Base { rule: boolean; code: number; inCode: boolean; paused: boolean; next: number; rebuild: number; boot: number }
function step(s: S) {
  s.t++
  if (s.t === -3 * PER) s.rule = false
  if (s.code > 0 && --s.code === 0) { s.inCode = true; s.rule = true }
  if (s.rebuild > 0) s.rebuild--
  if (s.boot > 0) s.boot--
  if (!s.paused && s.t > 0 && --s.next <= 0) { s.next = EVERY; if (!s.inCode) s.rule = false }
  const g = s.rebuild ? 0 : s.rule && !s.boot ? 100 : 8
  s.burn += spend(1 - g / 100)
  s.h.push([s.t, g, s.rule ? 0 : 100, 100])
  s.ok = g === 100 && (s.inCode || s.paused) ? s.ok + 1 : 0
}
export const greenTick: Sim<S> = {
  id: 'green-tick', part: 'infrastructure', title: 'The plan said one small change',
  summary: 'An infrastructure change was reviewed, applied and marked green. The app lost its database in the same minute.',
  brief: 'You are on call for Tiffin. The app cannot reach the database, and the database is fine. The pipeline applies the infrastructure code every few minutes.',
  ask: 'What did the change remove?',
  causes: ['The database password', 'A firewall rule that someone once added by hand and never wrote down in code', 'The DNS name of the database', 'The network between two zones'], answer: 1,
  clock: 16 * 60 + 40, before: [[0, 'You are paged: the app cannot reach its database.'], [-3, 'Pipeline: applied, 0 to add, 1 to change, 0 to destroy.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, rule: true, code: 0, inCode: false, paused: false, next: EVERY, rebuild: 0, boot: 0 }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (!a.inCode && b.inCode ? 'The rule is in the code, reviewed and applied.' : a.rule && !b.rule && b.t > 0 ? 'The pipeline ran. It found a rule that is not in the code, and removed it.' : a.rebuild && !b.rebuild ? 'The database is back, restored from its backup. The rule is still missing.' : undefined),
  gauges: s => { const g = s.h.at(-1)![1]; return [{ v: g + '%', label: 'Requests answered', tone: g < 95 ? 'bad' : 'good' }, { v: s.paused ? 'Paused' : `${Math.ceil(s.next / PER)} min`, label: 'Until the pipeline runs again', tone: !s.paused && !s.inCode && s.next < PER ? 'bad' : '' }] },
  lines: [{ label: 'Requests answered', kind: 'main' }, { label: 'Database out of reach', kind: 'bad' }, { label: 'Requests people make', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'hand', label: 'Add the rule back by hand', off: s => s.rule || s.rebuild > 0, run: s => { s.rule = true; return 'The app reaches its database again. The code still knows nothing about it.' } },
    { id: 'code', label: 'Add the rule to the code and send it through review', off: s => s.inCode || s.code > 0, run: s => { s.code = 3 * PER; return 'The change is on its way. Review and pipeline take three minutes.' } },
    { id: 'pause', label: 'Pause the pipeline', off: s => s.paused, run: s => { s.paused = true; return 'Nothing is applied until you allow it.' } },
    { id: 'old', label: 'Apply last week\'s version of the code', off: s => s.rebuild > 0, run: s => { s.rebuild = 10 * PER; return 'The plan said "1 to replace: the database". Nobody read it. It is rebuilding from a backup.' } },
    { id: 'boot', label: 'Restart the app', off: s => s.boot > 0, run: s => { s.boot = PER; return 'The app restarts, and still cannot reach the database.' } },
  ],
  limit: 25,
  expert(s) { if (!s.rule) s.rule = true; if (!s.code && !s.inCode) s.code = 3 * PER },
  win: 'The rule is back, and the pipeline will leave it alone.',
  explain: [
    'Months ago, during another incident, someone opened the firewall by hand. It worked, so nobody wrote it down. The code never knew. When a harmless change touched the same firewall, the tool made reality match the code and removed the rule.',
    'Adding it by hand is right in the first minute, and lasts until the next run. Put it into the code, or pause the pipeline until you have. Going back to old code looks safe, and that plan replaced the database.',
  ],
  next: 'After every incident, ask what was changed by hand. Then run a plan and see whether the code agrees.',
  lesson: 'infrastructure/what-plan-really-does',
  model: 'One firewall rule, one pipeline that runs every four minutes, and a database behind them. The numbers are illustrative.',
}
