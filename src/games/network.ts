/** Same network? Is this address inside that range? */
export const SECONDS = 60
export interface Ask { ip: string; net: string; yes: boolean; from: string; to: string }
export const text = (n: number) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.')
export const num = (s: string) => s.split('.').reduce((a, b) => a * 256 + +b, 0)
export function inside(ip: string, net: string) { const [base, len] = net.split('/'), size = 2 ** (32 - +len); return Math.floor(num(ip) / size) === Math.floor(num(base) / size) }
const BASES = ['10.0.0.0', '10.20.0.0', '172.16.0.0', '192.168.0.0', '100.64.0.0']
/** Starts with whole octets and gets to odd sizes. The wrong ones are near misses. */
export function ask(r: () => number, level: number): Ask {
  const lens = level < 4 ? [24, 16] : level < 9 ? [24, 23, 25, 16] : [20, 21, 22, 23, 25, 26, 27, 28], len = lens[Math.floor(r() * lens.length)], size = 2 ** (32 - len)
  const root = num(BASES[Math.floor(r() * BASES.length)]), base = root + Math.floor(r() * (65536 / size)) * size, yes = r() < 0.5
  const shift = yes ? 0 : (r() < 0.5 ? -1 : 1) * size, at = 1 + Math.floor(r() * (size - 2))
  // Neighbours below the first block would leave the private range, so go up there.
  const ip = base + (base + shift < root ? size : shift) + at
  return { ip: text(ip), net: `${text(base)}/${len}`, yes, from: text(base), to: text(base + size - 1) }
}
