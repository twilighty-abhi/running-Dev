/** Rush hour: keep a lunch app up for a minute. A tick is a fifth of a second, and one second is two minutes of lunch. */
import { rng } from '../drills/index.ts'
export const TPS = 5, LEN = 60 * TPS, EACH = 100, MAX = 10, BOOT = 4 * TPS, WARN = 5 * TPS
/** Orders are worth 4 a second per 100 requests. A server costs 1 a second. */
const EARN = 4 / EACH, RENT = 1
export interface Box { id: number; ready: number; dead?: boolean }
export interface Rush { t: number; boxes: Box[]; next: number; demand: number; served: number; lost: number; came: number; money: number; ideal: number; simple: boolean; h: [number, number, number][]; note: string; plan: number[]; kill: number; promo: number }
export function start(seed = 1): Rush {
  const r = rng(seed), kill = Math.floor((20 + r() * 6) * TPS), promo = Math.floor((34 + r() * 6) * TPS), wob = r() * 6
  const plan = Array.from({ length: LEN + 1 }, (_, t) => {
    const s = t / TPS, base = 110 + 470 / (1 + Math.exp(-(s - 17) / 4)) - 400 / (1 + Math.exp(-(s - 50) / 2.5))
    const p = t >= promo && t < promo + 9 * TPS ? 190 : 0
    return Math.max(60, base + p + 22 * Math.sin(s / 1.7 + wob) + 14 * Math.sin(s * 1.3))
  })
  return { t: 0, boxes: [{ id: 1, ready: 0 }, { id: 2, ready: 0 }], next: 3, demand: plan[0], served: plan[0], lost: 0, came: 0, money: 0, ideal: 0, simple: false, h: [[0, plan[0], 200]], note: 'Doors open. Two servers are running.', plan, kill, promo }
}
export const up = (s: Rush) => s.boxes.filter(b => !b.dead && b.ready <= s.t)
/** The simple menu makes each request cheaper, so servers carry half as much again, but orders are smaller. */
export const room = (s: Rush) => up(s).length * EACH * (s.simple ? 1.5 : 1)
export function add(s: Rush) { if (s.boxes.filter(b => !b.dead).length < MAX) s.boxes.push({ id: s.next++, ready: s.t + BOOT }) }
export function drop(s: Rush) { const live = s.boxes.filter(b => !b.dead); if (live.length > 1) s.boxes.splice(s.boxes.indexOf(live.at(-1)!), 1) }
export function step(s: Rush) {
  s.t++
  if (s.t === s.kill) { const b = up(s)[0]; if (b && up(s).length > 1) { b.dead = true; s.note = 'A server just died. Replace it.' } }
  if (s.t === s.kill + 3 * TPS) s.boxes = s.boxes.filter(b => !b.dead)
  if (s.t === s.promo - WARN) s.note = 'Marketing is about to send a push message.'
  if (s.t === s.promo) s.note = 'The push message is out. Everyone is hungry.'
  if (s.t === 47 * TPS) s.note = 'Lunch is ending. Servers still cost money.'
  s.demand = s.plan[s.t]
  const cap = room(s)
  // Past its limit a server does not just stall. It gets slower, so some of its work is wasted.
  const over = Math.max(0, s.demand / Math.max(cap, 1) - 1), ok = Math.min(s.demand, cap * (1 - Math.min(0.35, over * 0.5)))
  s.served = ok; s.came += s.demand / TPS; s.lost += (s.demand - ok) / TPS
  s.money += (ok * EARN * (s.simple ? 0.8 : 1) - s.boxes.length * RENT) / TPS
  s.ideal += (s.demand * EARN - Math.ceil(s.demand / EACH) * RENT) / TPS
  s.h.push([s.demand, ok, cap])
  return s.t >= LEN
}
/** 0 to 100: the money made, out of what a perfect forecast would have made. */
export const score = (s: Rush) => Math.max(0, Math.round((s.money / s.ideal) * 100))
/** Keeps one server spare and looks a few seconds ahead, as a good operator would. */
export function expert(s: Rush) {
  const ahead = Math.max(s.plan[Math.min(LEN, s.t + BOOT)], s.plan[Math.min(LEN, s.t + 2)]), want = Math.min(MAX, Math.ceil(ahead / EACH + 0.35)), have = s.boxes.filter(b => !b.dead).length
  if (have < want) add(s); else if (have > want + 1) drop(s)
}
