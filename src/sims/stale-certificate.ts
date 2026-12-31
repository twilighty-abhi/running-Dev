import { PER, spend, type Base, type Sim } from './types.ts'

interface S extends Base { good: number; next: number; roll: boolean; boot: number; order: number; only: boolean }
function step(s: S) {
  s.t++
  if (s.order > 0) s.order--
  if (s.boot > 0 && --s.boot === 0) s.good = 6
  if (s.roll && s.good < 6 && --s.next <= 0) { s.good++; s.next = 3 }
  const g = s.boot ? 0 : s.only && s.good < 6 ? Math.min(72, s.good * 36) : s.t < -3 * PER ? 100 : (s.good / 6) * 100
  s.burn += spend(1 - g / 100)
  s.h.push([s.t, g, s.t < -3 * PER ? 0 : ((6 - s.good) / 6) * 100, 100])
  s.ok = g === 100 ? s.ok + 1 : 0
}
export const staleCertificate: Sim<S> = {
  id: 'stale-certificate', part: 'networks', title: 'It was renewed three weeks ago',
  summary: 'At midnight two in three customers lost the site. The renewal job says everything went well.',
  brief: 'You are on call for Tiffin. Six proxies answer for the site. Since 00:00 most browsers and every phone app refuse to connect. The certificate on disk is good for two more months.',
  ask: 'Why do customers still see an expired certificate?',
  causes: ['The renewal failed quietly', 'Four proxies have been running since before the renewal and still use the old one from memory', 'The clocks on the phones are wrong', 'The certificate authority had an outage'], answer: 1,
  clock: 3, before: [[0, 'You are paged: connections dropped by two thirds.'], [-3, 'Midnight. The old certificate expires.'], [-5, 'Nightly job: "Certificate is valid, nothing to do."']],
  start() { const s: S = { t: -6 * PER, h: [], burn: 0, ok: 0, good: 2, next: 0, roll: false, boot: 0, order: 0, only: false }; while (s.t < 0) step(s); return s },
  step,
  tell: (a, b) => (a.boot && !b.boot ? 'All six proxies are back, with the new certificate.' : a.good < 6 && b.good === 6 ? 'The last proxy has read the new certificate.' : a.order && !b.order ? 'The new certificate is on disk, next to the good one you already had.' : undefined),
  gauges: s => { const g = Math.round(s.h.at(-1)![1]); return [{ v: g + '%', label: 'Customers who can connect', tone: g < 95 ? 'bad' : 'good' }, { v: `${s.boot ? 0 : s.good} of 6`, label: 'Proxies with the new certificate', tone: s.good < 6 ? 'bad' : 'good' }] },
  lines: [{ label: 'Customers who can connect', kind: 'main' }, { label: 'Proxies serving the old certificate', kind: 'bad' }, { label: 'Customers who try', kind: 'want' }],
  max: 100, unit: v => v + '%',
  acts: [
    { id: 'order', label: 'Order another certificate', off: s => s.order > 0, run: s => { s.order = PER; return 'The authority is working on it. It takes a minute.' } },
    { id: 'reload', label: 'Reload the proxies one after the other', off: s => s.roll || s.good === 6 || s.boot > 0, run: s => { s.roll = true; s.next = 3; return 'Each proxy reads its files again. Nobody is cut off.' } },
    { id: 'boot', label: 'Restart all proxies at once', off: s => s.boot > 0 || s.good === 6, run: s => { s.boot = PER; return 'All six go down together. Nobody can connect for a minute.' } },
    { id: 'two', label: 'Send everyone to the two good proxies', off: s => s.only || s.good === 6, run: s => { s.only = true; return 'Two proxies now carry what six did. They are full.' } },
  ],
  limit: 20,
  expert(s) { if (!s.roll) { s.roll = true; s.next = 3 } },
  win: 'Every proxy serves the new certificate.',
  explain: [
    'The renewal worked three weeks ago. It replaced a file, and that is all it did. A proxy reads the certificate when it starts, so the two that had been restarted since then were fine, and four went on with the copy in their memory until it expired.',
    'Another certificate would land next to the good one, and nobody would read that either. A restart helps and cuts everybody off for a minute. A reload reads the files and keeps the connections.',
  ],
  next: 'Measure the expiry date from outside, on the certificate that is really served. A file on disk proves nothing.',
  lesson: 'networks/certificates-that-renew',
  model: 'Six equal proxies and customers spread evenly over them. The numbers are illustrative.',
}
