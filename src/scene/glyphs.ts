/** Steel, cobalt and tomato objects drawn from a few isometric primitives. Every glyph stands on the point (0, 0). */
import type { NodeKind } from '../types.ts'

const poly = (pts: number[][], f: string) => `<polygon points="${pts.map(p => p.join()).join(' ')}" fill="${f}"/>`
type Skin = 's' | 'd' | 'm'
/** A box with a w-wide half diagonal, h tall, centred on x,y. Skins: steel, dark (cobalt), marked (tomato). */
const box = (x: number, y: number, w: number, h: number, c: Skin = 's') => {
  const d = w / 2
  return poly([[x - w, y - h], [x, y + d - h], [x, y + d], [x - w, y]], `url(#${c}l)`) +
    poly([[x + w, y - h], [x, y + d - h], [x, y + d], [x + w, y]], `url(#${c}r)`) +
    poly([[x, y - d - h], [x + w, y - h], [x, y + d - h], [x - w, y - h]], `url(#${c}t)`)
}
const tin = (y: number, w: number, h: number, top: string) =>
  `<path d="M${-w} ${y - h}V${y}A${w} ${w * 0.46} 0 0 0 ${w} ${y}V${y - h}Z" fill="url(#tin)"/><ellipse cx="0" cy="${y - h}" rx="${w}" ry="${w * 0.46}" fill="${top}"/>`
/** Surface detail: hidden when the object is only an outline. */
const mark = (d: string, w = 2.5, c = '#1b1714') => `<path class="d" d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
const POP = '#ff5a30'
const slots = [0, 1, 2].map(i => mark(`M-28 ${-49 + i * 17}L-7 ${-38.5 + i * 17}`, 4)).join('')
const person = (a: number, b: number) => `<path d="M${a - 8} ${b}v-13a8 8 0 0 1 16 0v13z" fill="#2443e0"/><circle cx="${a}" cy="${b - 28}" r="6.5" fill="#ffd9b8"/>`

export const glyph: Record<Exclude<NodeKind, 'area' | 'text'>, string> = {
  people: [[-26, -2], [0, -14], [26, -2], [-13, 10], [13, 10]].map(([a, b]) => person(a, b)).join(''),
  person: person(0, 8),
  phone: box(0, 0, 15, 46, 'd') + mark('M-11 -40L-4 -36.5V-2L-11 -5.500Z', 1.5, '#ffffff'),
  server: box(0, 0, 34, 62) + slots + mark('M22 -44L28 -47', 3.5, POP),
  vm: box(0, 0, 32, 26) + box(0, -26, 22, 24) + mark('M10 -39L16 -42', 3, POP),
  pod: box(0, 0, 21, 22) + mark('M-14 -14L-6 -10', 3) + mark('M9 -11L14 -13.500', 3, POP),
  node: box(0, 4, 50, 10, 'd') + box(-16, -6, 14, 16) + box(16, -6, 14, 16) + box(0, -14, 14, 16) + box(0, 2, 14, 16),
  lb: box(0, 0, 42, 12) + mark('M-15 -5L13 -19M2 -20L13 -19L9 -11'),
  cdn: box(0, 0, 40, 8, 'd') + box(0, -8, 30, 8) + box(0, -16, 20, 8) + mark('M-6 -24L6 -24', 3, POP),
  gate: box(0, 0, 42, 10) + box(-21, -10, 7, 36) + box(21, -10, 7, 36) + mark('M-21 -42H21', 5, POP),
  db: [0, 1, 2].map(i => tin(-i * 19, 33, 17, i === 2 ? 'url(#lid)' : '#8f99b3')).join('') + mark('M-20 -55C-20 -86 20 -86 20 -55', 4, '#1b1714'),
  cache: tin(0, 30, 14, 'url(#lid)') + mark('M4 -24L-7 -12H5L-4 -3', 2.5),
  queue: [-26, 0, 26].map((x, i) => box(x, x / 2 - 2, 12, 16 - i * 2)).join('') + mark('M30 24L44 31M37 33L44 31L41 24', 2, '#ffffff'),
  bucket: `<path d="M-30 -40L-22 0A22 10 0 0 0 22 0L30 -40Z" fill="url(#tin)"/><ellipse cx="0" cy="-40" rx="30" ry="13" fill="#8f99b3"/>` + mark('M-26 -18A26 11 0 0 0 26 -18', 2, '#7d88a6'),
  box: box(0, 0, 30, 30, 'd') + mark('M-15 -37.500L15 -22.500V-2', 3, '#ffffff'),
  monitor: box(0, 0, 24, 8, 'd') + box(0, -8, 5, 20) + poly([[-34, -74], [30, -42], [30, -8], [-34, -40]], 'url(#dl)') + poly([[-34, -74], [30, -42], [34, -44], [-30, -76]], 'url(#st)') + mark('M-28 -47L-16 -44L-8 -52L2 -28L10 -36L24 -20', 2.5, POP),
  repo: box(0, 0, 28, 14, 'd') + box(0, -14, 28, 14) + box(0, -28, 28, 6, 'd') + mark('M-7 -40V-30M7 -40C7 -32 -7 -36 -7 -30', 2.5, '#ffffff'),
  pipeline: box(0, 4, 54, 6, 'd') + box(-24, -10, 11, 14) + box(0, 2, 11, 14, 'm') + box(24, 14, 11, 14),
  registry: box(-14, -4, 16, 18, 'd') + box(16, -4, 16, 18, 'd') + box(0, 6, 16, 18) + box(0, -16, 16, 18),
  dns: tin(0, 34, 6, 'url(#lid)') + mark('M0 -21V9M-30 -6H30M-17 -17C-9 -10 -9 -2 -17 5M17 -17C9 -10 9 -2 17 5', 1.5),
  key: box(0, 0, 26, 34) + `<circle class="d" cx="-13" cy="-13" r="6" fill="none" stroke="#1b1714" stroke-width="3"/>` + mark('M-13 -7V4', 3),
  switch: box(0, 0, 44, 12, 'd') + [0, 1, 2, 3].map(i => mark(`M${-36 + i * 9} ${-4 + i * 4.5}L${-31 + i * 9} ${-1.5 + i * 4.5}`, 4, i === 1 ? POP : '#ffffff')).join(''),
  gpu: box(0, 0, 44, 16, 'd') + `<ellipse class="d" cx="-13" cy="-17" rx="13" ry="6.500" fill="none" stroke="#ffffff" stroke-width="2.500"/><ellipse class="d" cx="14" cy="-15" rx="13" ry="6.500" fill="none" stroke="#ffffff" stroke-width="2.500"/>` + mark('M8 14L36 0', 3, POP),
  model: poly([[0, -70], [30, -52], [0, -36], [-30, -52]], 'url(#st)') + poly([[-30, -52], [0, -36], [0, 6], [-30, -16]], 'url(#sl)') + poly([[30, -52], [0, -36], [0, 6], [30, -16]], 'url(#sr)') + mark('M-15 -44V-5M15 -44V-5M-30 -34L0 -15L30 -34', 1.5),
  control: box(0, 0, 32, 20, 'd') + box(0, -20, 32, 8) + box(0, -28, 14, 20) + mark('M-24 -4L-14 1', 3, POP),
  disk: box(0, 0, 34, 14) + `<ellipse class="d" cx="0" cy="-14" rx="17" ry="8.500" fill="none" stroke="#1b1714" stroke-width="2"/>` + mark('M0 -14L10 -19', 2),
  flag: box(0, 0, 16, 6, 'd') + mark('M0 -4V-62', 4, '#1b1714') + `<path d="M1 -62L36 -52L1 -40Z" fill="${POP}"/>`,
  bill: poly([[-26, -66], [18, -44], [18, 8], [-26, -14]], '#ffffff') + mark('M-18 -48L8 -35M-18 -36L8 -23M-18 -24L-4 -17', 2.5) + mark('M-2 -4L12 3', 3.5, '#ff5a30'),
}
/** How far each object rises above its base, for fitting the view. */
export const tall = (k: NodeKind) => (k === 'area' || k === 'text' ? 10 : ['monitor', 'db', 'server', 'model', 'bill', 'flag'].includes(k) ? 84 : 58)

/** Half the width of each base, and the height of the drawing: for its shadow, and for cropping it on its own. */
const size: Record<Exclude<NodeKind, 'area' | 'text'>, [number, number]> = {
  people: [34, 50], person: [10, 30], phone: [15, 56], server: [34, 80], vm: [32, 64], pod: [21, 34], node: [50, 44], lb: [42, 34], cdn: [40, 38], gate: [42, 54], db: [33, 82], cache: [30, 30], queue: [38, 34], bucket: [30, 54], box: [30, 46],
  monitor: [34, 78], repo: [28, 64], pipeline: [54, 34], registry: [32, 46], dns: [34, 24], key: [26, 48], switch: [44, 34], gpu: [44, 40], model: [30, 72], control: [32, 64], disk: [34, 34], flag: [34, 64], bill: [24, 68],
}
const of = (k: NodeKind) => (k === 'area' || k === 'text' ? [34, 40] : size[k])
export const shade = (k: NodeKind) => { const [w, t] = of(k), a = t * 0.42, h = w / 2; return `M0 ${h}L${-w} 0L0 ${-h}L${a} ${-h - a / 2}L${w + a} ${-a / 2}L${a} ${h - a / 2}Z` }
/** A square view that holds one object and most of its shadow. */
export const crop = (k: NodeKind) => { const [w, t] = of(k), W = 2 * w + t * 0.3, H = t + w / 2, d = Math.max(W, H, 66) + 6; return `${(-w - 3 - (d - 6 - W) / 2).toFixed(1)} ${(-t - 3 - (d - 6 - H) / 2).toFixed(1)} ${d.toFixed(1)} ${d.toFixed(1)}` }

const flat = (id: string, a: string, b = a) => `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const steel = '<stop stop-color="#a7b1ca"/><stop offset=".2" stop-color="#fff"/><stop offset=".5" stop-color="#d3daea"/><stop offset=".72" stop-color="#f4f6fb"/><stop offset="1" stop-color="#7d88a6"/>'
/** Light falls from the left: tops are lightest, right faces darkest. */
export const defs = '<defs>' + flat('st', '#ffffff') + flat('sl', '#eef1f8', '#dbe1ee') + flat('sr', '#aeb8d0', '#98a3bf') +
  flat('dt', '#5b75ff') + flat('dl', '#2f4ff0', '#2443e0') + flat('dr', '#172fa8', '#13278c') +
  flat('mt', '#ff9272') + flat('ml', '#ff6a45', '#ff5a30') + flat('mr', '#cc3a14', '#b53010') +
  `<linearGradient id="tin">${steel}</linearGradient><linearGradient id="lid"><stop stop-color="#e6eaf4"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#cfd7e8"/></linearGradient></defs>`
