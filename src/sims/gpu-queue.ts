import { PER, spend, type Base, type Sim } from './types.ts'

/** An LLM feature: long prompts fill GPU memory, requests are pushed out and restarted, and scaling is slow. */
interface S extends Base { long: number; wait: number; gpus: number; coming: number; cap: boolean; small: boolean; limit: boolean }
const RATE = 24
function step(s: S) {
  s.t++
  if (s.t >= -4 * PER) s.long = Math.min(0.5, s.long + 0.02)
  if (s.coming > 0 && --s.coming === 0) s.gpus = 4
  const share = s.cap ? 0 : s.long, cost = 1 + share * 7 // a long prompt costs eight times a short one
  const load = s.limit ? Math.min(RATE, 14) : RATE, inBig = s.small ? load * 0.3 : load
  const cap = (s.gpus * 20) / cost, thrash = s.wait > 20 ? 0.75 : 1
  s.wait = Math.max(0, Math.min(60, s.wait + (((inBig - cap * thrash) / Math.max(1, cap)) * 5)))
  const good = s.wait < 4 ? 1 : s.wait < 12 ? 0.6 : 0.05
  const refused = 1 - load / RATE
  const ok = (1 - refused) * (s.small ? 0.7 + 0.3 * good : good) * (s.cap ? 0.99 : 1)
  s.burn += spend(1 - ok)
  s.h.push([s.t, ok * 100, Math.min(100, s.wait), 100])
  s.ok = ok > 0.95 ? s.ok + 1 : 0
}
export const gpuQueue: Sim<S> = {
  id: 'gpu-queue', part: 'model-serving', title: 'The assistant thinks for a minute',
  summary: 'Tiffin\'s meal assistant takes a minute to say its first word. The GPUs show 100% busy, as they always do.',
  brief: 'You are on call for Tiffin. The meal assistant, a language model on two GPUs, has gone from answering in under a second to waiting a minute before the first word. The number of requests has not changed. A new "paste your whole diet plan" button went live today.',
  ask: 'What changed?',
  causes: ['The GPUs are overheating', 'Long prompts take many times the memory and work of short ones', 'Someone deployed a bigger model', 'More people are using it'], answer: 1,
  clock: 10 * 60 + 17, before: [[0, 'You are paged: time to first word above 10 seconds.'], [-4, 'Feature "paste your diet plan" enabled for everyone.']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, long: 0, wait: 0, gpus: 2, coming: 0, cap: false, small: false, limit: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (a.gpus !== b.gpus ? 'Two more GPUs have loaded the model and joined.' : a.wait > 4 && b.wait <= 4 ? 'The line is gone.' : undefined),
  gauges: s => { const [, g] = s.h.at(-1)!; return [{ v: Math.round(g) + '%', label: 'Answers in good time', tone: g < 95 ? 'bad' : 'good' }, { v: s.wait < 1 ? '0.4 s' : `${Math.round(s.wait)} s`, label: 'Wait for the first word', tone: s.wait > 4 ? 'bad' : '' }] },
  lines: [{ label: 'Answers in good time', kind: 'main' }, { label: 'Seconds to the first word', kind: 'bad' }, { label: 'Normal', kind: 'want' }],
  max: 100, unit: v => String(v),
  acts: [
    { id: 'cap', label: 'Limit how long a prompt may be', off: s => s.cap, run: s => { s.cap = true; return 'Very long prompts get a polite "please shorten this". The line starts to drain.' } },
    { id: 'gpu', label: 'Add two GPUs', off: s => s.coming > 0 || s.gpus > 2, run: s => { s.coming = 9 * PER; return 'Requested. Finding machines and loading the model takes about nine minutes.' } },
    { id: 'small', label: 'Send easy questions to a smaller model', off: s => s.small, run: s => { s.small = true; return 'Seven in ten questions now go to a small model on spare capacity.' } },
    { id: 'limit', label: 'Refuse some requests', off: s => s.limit, run: s => { s.limit = true; return 'You accept 14 requests a second and turn the rest away at once.' } },
    { id: 'boot', label: 'Restart the model servers', run: s => { s.wait = 60; return 'Restarted. Loading the model takes a while, and the line is waiting when it returns.' } },
  ],
  limit: 25,
  expert(s) { if (!s.cap) s.cap = true },
  win: 'The first word arrives in under a second again.',
  explain: [
    'The number of requests was flat, and the work was not. A pasted diet plan is many times longer than a question. Reading it takes GPU time, and remembering it takes GPU memory, so far fewer conversations fit at once and everyone else waits in line.',
    'A limit on prompt length removes the expensive work at once. More GPUs help, but only after minutes of loading. The "100% busy" gauge said nothing, because it reads the same with one conversation or fifty.',
  ],
  next: 'Next time, ask: am I counting requests, or the work inside them? For language models, count tokens and time to first token.',
  lesson: 'model-serving/metrics-that-matter',
  model: 'Two GPUs, a fixed request rate, and long prompts that cost eight times a short one. The numbers are illustrative.',
}
