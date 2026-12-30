/** Steel objects drawn from a few isometric primitives. Every glyph stands on the point (0, 0). */
import type { NodeKind } from '../types.ts'

const poly = (pts: number[][], f: string) => `<polygon points="${pts.map(p => p.join()).join(' ')}" fill="${f}"/>`
type Skin = 's' | 'd' | 'm'
/** A box with a w-wide half diagonal, h tall, centred on x,y. Skins: steel, dark, marigold. */
const box = (x: number, y: number, w: number, h: number, c: Skin = 's') => {
  const d = w / 2
  return poly([[x - w, y - h], [x, y + d - h], [x, y + d], [x - w, y]], `url(#${c}l)`) +
    poly([[x + w, y - h], [x, y + d - h], [x, y + d], [x + w, y]], `url(#${c}r)`) +
    poly([[x, y - d - h], [x + w, y - h], [x, y + d - h], [x - w, y - h]], `url(#${c}t)`)
}
const tin = (y: number, w: number, h: number, top: string) =>
  `<path d="M${-w} ${y - h}V${y}A${w} ${w * 0.46} 0 0 0 ${w} ${y}V${y - h}Z" fill="url(#tin)"/><ellipse cx="0" cy="${y - h}" rx="${w}" ry="${w * 0.46}" fill="${top}"/>`
/** Surface detail: hidden when the object is only an outline. */
const mark = (d: string, w = 2.5, c = '#2b2b2c') => `<path class="d" d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
const POP = '#ffc93c'
const slots = [0, 1, 2].map(i => mark(`M-28 ${-49 + i * 17}L-7 ${-38.5 + i * 17}`, 4)).join('')
const person = (a: number, b: number) => `<path d="M${a - 8} ${b}v-13a8 8 0 0 1 16 0v13z" fill="url(#sl)"/><circle cx="${a}" cy="${b - 28}" r="6.5" fill="#f3f3f0"/>`

export const glyph: Record<Exclude<NodeKind, 'area' | 'text'>, string> = {
  people: [[-26, -2], [0, -14], [26, -2], [-13, 10], [13, 10]].map(([a, b]) => person(a, b)).join(''),
  person: person(0, 8),
  phone: box(0, 0, 15, 46, 'd') + mark('M-11 -40L-4 -36.5V-2L-11 -5.500Z', 1.5, '#d9d9d6'),
  server: box(0, 0, 34, 62) + slots + mark('M22 -44L28 -47', 3.5, POP),
  vm: box(0, 0, 32, 26) + box(0, -26, 22, 24) + mark('M10 -39L16 -42', 3, POP),
  pod: box(0, 0, 21, 22) + mark('M-14 -14L-6 -10', 3) + mark('M9 -11L14 -13.500', 3, POP),
  node: box(0, 4, 50, 10, 'd') + box(-16, -6, 14, 16) + box(16, -6, 14, 16) + box(0, -14, 14, 16) + box(0, 2, 14, 16),
  lb: box(0, 0, 42, 12) + mark('M-15 -5L13 -19M2 -20L13 -19L9 -11'),
  cdn: box(0, 0, 40, 8, 'd') + box(0, -8, 30, 8) + box(0, -16, 20, 8) + mark('M-6 -24L6 -24', 3, POP),
  gate: box(0, 0, 42, 10) + box(-21, -10, 7, 36) + box(21, -10, 7, 36) + mark('M-21 -42H21', 5, POP),
  db: [0, 1, 2].map(i => tin(-i * 19, 33, 17, i === 2 ? 'url(#lid)' : '#2f2f30')).join('') + mark('M-14 -56C-14 -82 14 -82 14 -56', 3, '#c9c9c6'),
  cache: tin(0, 30, 14, 'url(#lid)') + mark('M4 -24L-7 -12H5L-4 -3', 2.5),
  queue: [-26, 0, 26].map((x, i) => box(x, x / 2 - 2, 12, 16 - i * 2)).join('') + mark('M30 24L44 31M37 33L44 31L41 24', 2, '#a9a9a8'),
  bucket: `<path d="M-30 -40L-22 0A22 10 0 0 0 22 0L30 -40Z" fill="url(#tin)"/><ellipse cx="0" cy="-40" rx="30" ry="13" fill="#2f2f30"/>` + mark('M-26 -18A26 11 0 0 0 26 -18', 2, '#6d6d6f'),
  box: box(0, 0, 30, 30, 'd') + mark('M-15 -37.500L15 -22.500V-2', 3, '#a9a9a8'),
  monitor: box(0, 0, 24, 8, 'd') + box(0, -8, 5, 20) + poly([[-34, -74], [30, -42], [30, -8], [-34, -40]], 'url(#dl)') + poly([[-34, -74], [30, -42], [34, -44], [-30, -76]], 'url(#st)') + mark('M-28 -47L-16 -44L-8 -52L2 -28L10 -36L24 -20', 2.5, POP),
  repo: box(0, 0, 28, 14, 'd') + box(0, -14, 28, 14) + box(0, -28, 28, 6, 'd') + mark('M-7 -40V-30M7 -40C7 -32 -7 -36 -7 -30', 2.5, '#e2e2df'),
  pipeline: box(0, 4, 54, 6, 'd') + box(-24, -10, 11, 14) + box(0, 2, 11, 14, 'm') + box(24, 14, 11, 14),
  registry: box(-14, -4, 16, 18, 'd') + box(16, -4, 16, 18, 'd') + box(0, 6, 16, 18) + box(0, -16, 16, 18),
  dns: tin(0, 34, 6, 'url(#lid)') + mark('M0 -21V9M-30 -6H30M-17 -17C-9 -10 -9 -2 -17 5M17 -17C9 -10 9 -2 17 5', 1.5),
  key: box(0, 0, 26, 34) + `<circle class="d" cx="-13" cy="-13" r="6" fill="none" stroke="#2b2b2c" stroke-width="3"/>` + mark('M-13 -7V4', 3),
  switch: box(0, 0, 44, 12, 'd') + [0, 1, 2, 3].map(i => mark(`M${-36 + i * 9} ${-4 + i * 4.5}L${-31 + i * 9} ${-1.5 + i * 4.5}`, 4, i === 1 ? POP : '#a9a9a8')).join(''),
  gpu: box(0, 0, 44, 16, 'd') + `<ellipse class="d" cx="-13" cy="-17" rx="13" ry="6.500" fill="none" stroke="#c9c9c6" stroke-width="2.500"/><ellipse class="d" cx="14" cy="-15" rx="13" ry="6.500" fill="none" stroke="#c9c9c6" stroke-width="2.500"/>` + mark('M8 14L36 0', 3, POP),
  model: poly([[0, -70], [30, -52], [0, -36], [-30, -52]], 'url(#st)') + poly([[-30, -52], [0, -36], [0, 6], [-30, -16]], 'url(#sl)') + poly([[30, -52], [0, -36], [0, 6], [30, -16]], 'url(#sr)') + mark('M-15 -44V-5M15 -44V-5M-30 -34L0 -15L30 -34', 1.5),
  control: box(0, 0, 32, 20, 'd') + box(0, -20, 32, 8) + box(0, -28, 14, 20) + mark('M-24 -4L-14 1', 3, POP),
  disk: box(0, 0, 34, 14) + `<ellipse class="d" cx="0" cy="-14" rx="17" ry="8.500" fill="none" stroke="#2b2b2c" stroke-width="2"/>` + mark('M0 -14L10 -19', 2),
  flag: box(0, 0, 16, 6, 'd') + mark('M0 -4V-62', 3, '#d9d9d6') + `<path d="M1 -62L36 -52L1 -40Z" fill="${POP}"/>`,
  bill: poly([[-26, -66], [18, -44], [18, 8], [-26, -14]], '#ecece9') + mark('M-18 -48L8 -35M-18 -36L8 -23M-18 -24L-4 -17', 2.5) + mark('M-2 -4L12 3', 3.5, '#b8860b'),
}
/** How far each object rises above its base, for fitting the view. */
export const tall = (k: NodeKind) => (k === 'area' || k === 'text' ? 10 : ['monitor', 'db', 'server', 'model', 'bill', 'flag'].includes(k) ? 84 : 58)

const grad = (id: string, st: [number, string][], v = false) =>
  `<linearGradient id="${id}" ${v ? 'x2="0" y2="1"' : 'x2="1" y2="0"'}>${st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`
export const defs = '<defs>' + grad('st', [[0, '#d9d9d6'], [1, '#fbfbf9']]) + grad('sl', [[0, '#b9b9b6'], [1, '#77777a']], true) + grad('sr', [[0, '#6e6e70'], [1, '#38383a']], true) +
  grad('dt', [[0, '#4a4a4c'], [1, '#6a6a6c']]) + grad('dl', [[0, '#3a3a3c'], [1, '#242425']], true) + grad('dr', [[0, '#2a2a2b'], [1, '#191919']], true) +
  grad('mt', [[0, '#ffd866'], [1, '#ffe49a']]) + grad('ml', [[0, '#ffc93c'], [1, '#c4941a']], true) + grad('mr', [[0, '#b98a16'], [1, '#7d5c0a']], true) +
  grad('tin', [[0, '#5b5b5d'], [0.22, '#f7f7f4'], [0.42, '#a9a9a8'], [0.7, '#e2e2df'], [1, '#444446']]) + grad('lid', [[0, '#bcbcba'], [0.5, '#ffffff'], [1, '#8c8c8c']]) + '</defs>'
