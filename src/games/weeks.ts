/** Twelve weeks: lead a small team for a quarter. Every choice moves four things, and none may reach zero. */
import { rng } from '../drills/index.ts'
export const WEEKS = 12
export const METERS = ['Customers', 'Team', 'Money', 'Product'] as const
export type Four = [number, number, number, number]
export interface Side { say: string; fx: Four; then: string; later?: string }
/** `only` cards come back because of an earlier choice. */
export interface Card { id: string; who: string; t: string; a: Side; b: Side; only?: true }
export const cards: Card[] = [
  { id: 'backup', who: 'Meera, database', t: 'We have never tried to restore a backup. I need two days for it.', a: { say: 'Take the two days', fx: [0, 6, 0, -12], then: 'The restore failed twice, and then it worked. Now you know how.' }, b: { say: 'After the release', fx: [0, -6, 0, 12], then: 'The release is on time.', later: 'loss' } },
  { id: 'loss', only: true, who: 'Meera, database', t: 'Someone deleted a table, and the backup does not restore. Do we tell customers?', a: { say: 'Tell them today, with what we know', fx: [-18, 2, -8, -8], then: 'Many are angry. Most stay, because you said it first.' }, b: { say: 'Wait until we know more', fx: [-34, -10, -4, 0], then: 'They heard it from someone else.' } },
  { id: 'big', who: 'The sales lead', t: 'A big customer signs if we promise the export feature by Friday.', a: { say: 'Promise it', fx: [4, -18, 20, 10], then: 'Signed. The team works through the weekend.', later: 'tired' }, b: { say: 'Offer a date we can keep', fx: [4, 6, 6, -2], then: 'They grumble, and sign two weeks later.' } },
  { id: 'tired', only: true, who: 'Dev, on call', t: 'I have been paged eleven nights in a row. I am looking at other jobs.', a: { say: 'Fix the noisiest alerts this week', fx: [2, 18, 0, -14], then: 'Nine alerts are gone. Nobody misses them.' }, b: { say: 'Thank them, and hold on until the quarter ends', fx: [-6, -26, -4, 6], then: 'Dev resigned on Thursday.' } },
  { id: 'k8s', who: 'Arjun, engineer', t: 'We should move to Kubernetes. Everyone uses it.', a: { say: 'Start the move', fx: [-2, -4, -14, -16], then: 'Three months of work begin. The app does what it did before.', later: 'moved' }, b: { say: 'What hurts today?', fx: [0, 6, 2, 6], then: 'It turns out that deploys hurt. You fix the deploys.' } },
  { id: 'moved', only: true, who: 'Arjun, engineer', t: 'We are halfway to Kubernetes, and now run two platforms. Go on?', a: { say: 'Finish it', fx: [-4, -10, -10, -8], then: 'It runs. Two people understand it.' }, b: { say: 'Stop, and go back', fx: [0, -8, 4, 2], then: 'It is embarrassing for a week, and cheaper for years.' } },
  { id: 'bill', who: 'Finance', t: 'The cloud bill is 40% higher than last quarter. Can you cut it?', a: { say: 'Spend a week on it', fx: [0, -2, 20, -10], then: 'Old snapshots and test clusters were half of it.' }, b: { say: 'Growth costs money', fx: [0, 0, -16, 4], then: 'Finance now reads every invoice.' } },
  { id: 'flaky', who: 'The tests', t: 'One test in thirty fails for no reason. People press "run again" until it is green.', a: { say: 'Stop and fix them', fx: [6, 12, 0, -12], then: 'A red build means something again.' }, b: { say: 'Keep pressing', fx: [-4, -8, 0, 8], then: 'A real failure went through on the third try.', later: 'bug' } },
  { id: 'bug', only: true, who: 'Support', t: 'Customers are charged twice. The release from Tuesday did it.', a: { say: 'Roll back now', fx: [-8, 2, -6, -6], then: 'Ten minutes, and it is over. Refunds go out today.' }, b: { say: 'Fix it forward, we are nearly there', fx: [-24, -10, -12, 2], then: 'Nearly there took four hours.' } },
  { id: 'patch', who: 'Security', t: 'A library we use has a serious hole. The fix needs a day of testing.', a: { say: 'Do it today', fx: [4, -4, 0, -8], then: 'Patched. Nobody will ever thank you for it.' }, b: { say: 'Put it in the next sprint', fx: [0, 0, 0, 8], then: 'It is on the board, third from the top.', later: 'breach' } },
  { id: 'breach', only: true, who: 'Security', t: 'Someone used that hole. We see downloads we cannot explain.', a: { say: 'Cut access and change every key', fx: [-14, -10, -10, -10], then: 'A terrible day. It stopped there.' }, b: { say: 'Watch them for a while to learn more', fx: [-32, -10, -16, 0], then: 'You learned that they took everything.' } },
  { id: 'senior', who: 'Recruiting', t: 'We found a strong engineer, at a price above our range.', a: { say: 'Hire her', fx: [4, 16, -18, 6], then: 'She deletes a third of the pipeline in her first week.' }, b: { say: 'Keep looking', fx: [0, -8, 4, -4], then: 'The team hears that help is not coming yet.' } },
  { id: 'blame', who: 'Your manager', t: 'Who caused last week\'s outage? I want a name.', a: { say: 'Explain what let it happen', fx: [2, 16, -2, 0], then: 'The next mistake is reported within a minute.' }, b: { say: 'Give the name', fx: [0, -24, 2, 0], then: 'People stop telling you things.' } },
  { id: 'friday', who: 'Product', t: 'The new checkout is ready. It is Friday, 16:30.', a: { say: 'Ship it to 5%, and watch', fx: [4, -4, 4, 10], then: 'A small bug at 5% is a small bug.' }, b: { say: 'Ship it to everyone', fx: [-14, -14, 0, 14], then: 'It was not a quiet weekend.' } },
  { id: 'ai', who: 'The board', t: 'Can we have an assistant in the app by next month?', a: { say: 'Build a small one, for one question', fx: [8, 2, -8, 10], then: 'It answers "where is my order". That was the question people had.' }, b: { say: 'Announce a big one', fx: [-8, -14, -14, 16], then: 'The launch post was very good.' } },
  { id: 'doc', who: 'A new colleague', t: 'It took me nine days to run the app on my laptop.', a: { say: 'Pair up and fix the setup', fx: [0, 14, 0, -6], then: 'The next one needs an hour.' }, b: { say: 'Everyone goes through that', fx: [0, -12, 0, 2], then: 'So will the next one.' } },
  { id: 'status', who: 'Support', t: 'The app is slow. 200 people have asked. Do we post on the status page?', a: { say: 'Post it now', fx: [10, 2, -2, 0], then: 'The questions stop within minutes.' }, b: { say: 'Only if it gets worse', fx: [-14, -4, 0, 0], then: 'It got worse. So did the messages.' } },
  { id: 'rewrite', who: 'Arjun, engineer', t: 'The order code is a mess. Give me three months and I will rewrite it.', a: { say: 'Go ahead', fx: [-6, 6, -14, -18], then: 'It is beautiful, and it does not do refunds yet.' }, b: { say: 'One piece at a time, in production', fx: [2, -2, -2, 4], then: 'The worst file is gone in two weeks.' } },
  { id: 'region', who: 'An adviser', t: 'Real companies run in two regions. You should too.', a: { say: 'Build the second region', fx: [2, -12, -20, -10], then: 'Your bill has a twin. So do your problems.' }, b: { say: 'Write down how we would rebuild', fx: [4, 2, -2, -2], then: 'The page is one page long, and somebody tried it.' } },
  { id: 'partner', who: 'A partner', t: 'Our API is down three times a week. Your orders depend on it.', a: { say: 'Put a queue and a fallback in between', fx: [14, 2, -4, -8], then: 'They were down on Wednesday. Nobody noticed.' }, b: { say: 'Send them a strong email', fx: [-14, -4, 0, 4], then: 'They answered that they value the partnership.' } },
  { id: 'price', who: 'Finance', t: 'We could commit to three years of servers and save 45%.', a: { say: 'Commit for the part we always use', fx: [0, 0, 16, 0], then: 'You pay less for what was there anyway.' }, b: { say: 'Commit for all of it', fx: [0, -2, 6, -10], then: 'Cheaper by the hour, and you now own hours you do not need.' } },
  { id: 'feature', who: 'Product', t: 'Customers ask for group orders more than for anything else.', a: { say: 'Build the smallest version', fx: [14, -4, 4, 14], then: 'Offices love it. The big version can wait.' }, b: { say: 'Finish the infrastructure work first', fx: [-12, 4, -4, -8], then: 'The infrastructure is excellent. The customers are elsewhere.' } },
]
export interface Quarter { week: number; m: Four; deck: Card[]; due: { id: string; at: number }[]; card: Card; last?: string; out?: string }
const clamp = (v: number) => Math.max(0, Math.min(100, v))
function draw(q: Pick<Quarter, 'deck' | 'due' | 'week'>) {
  const i = q.due.findIndex(d => d.at <= q.week)
  if (i >= 0) { const [d] = q.due.splice(i, 1); return cards.find(c => c.id === d.id)! }
  return q.deck.pop()!
}
export function begin(seed: number): Quarter {
  const r = rng(seed), deck = cards.filter(c => !c.only)
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
  const q = { week: 1, deck, due: [] as Quarter['due'] }
  return { ...q, m: [55, 55, 55, 55], card: draw(q) }
}
export const over = (q: Quarter) => !!q.out || q.week > WEEKS
/** Standing still costs a little: every week each of the four drops by two. */
export function choose(q: Quarter, side: 'a' | 'b'): Quarter {
  const c = q.card[side], m = q.m.map((v, i) => clamp(v + c.fx[i] - 2)) as Four, i = m.findIndex(v => v <= 0)
  const n = { ...q, m, week: q.week + 1, last: c.then, deck: [...q.deck], due: [...q.due, ...(c.later ? [{ id: c.later, at: q.week + 3 }] : [])] }
  if (i >= 0) return { ...n, out: METERS[i] }
  return over(n) ? n : { ...n, card: draw(n) }
}
/** Half for the weeks you lasted, half for what you leave behind. */
export const score = (q: Quarter) => Math.round(((q.week - 1) / WEEKS) * 50 + (q.out ? 0 : q.m.reduce((a, b) => a + b, 0) / 8))
