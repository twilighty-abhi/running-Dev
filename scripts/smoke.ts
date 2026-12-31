/** Opens pages of the built site in Chrome and fails on errors, sideways scroll or an empty page.
 *  Usage: npm run build && npm run smoke [-- --all] [-- --shots=dir path path] */
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright-core'
import { preview } from 'vite'
import { files, idOf } from './content-lib.ts'

const args = process.argv.slice(2), shots = args.find(a => a.startsWith('--shots='))?.slice(8), only = args.filter(a => a.startsWith('/')), all = args.includes('--all')
const url = { lessons: '/learn/', companies: '/companies/', capstones: '/capstones/', stories: '/stories/', incidents: '/incidents/', replays: '/replays/', blueprints: '/blueprints/', cheatsheets: '/cheatsheets/' } as Record<string, string>
const byKind = new Map<string, string[]>()
for (const f of files()) { const { kind, id } = idOf(f); if (url[kind]) byKind.set(kind, [...(byKind.get(kind) ?? []), url[kind] + id]) }
const src = join(import.meta.dirname, '../src')
const { sims } = await import('../src/sims/index.ts'), { drills } = await import('../src/drills/index.ts'), { games } = await import('../src/games/catalog.ts')
const catalog = readFileSync(join(src, 'labs/catalog.ts'), 'utf8'), labs = [...catalog.matchAll(/\bid: '([^']+)'/g)].map(m => m[1])
const fixed = ['/', '/course', '/course/safe-delivery', '/practice', '/record', '/review', '/about', '/toolkit', '/glossary', '/companies', '/capstones', '/nowhere', '/games', ...games.map(g => `/games/${g.id}`), ...sims.map(s => `/incident/${s.id}`), ...drills.map(d => `/drills/${d.id}`), ...labs.map(l => `/labs/${l}`)]
const [part, of] = (args.find(a => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number)
const paths = (only.length ? only : [...fixed, ...[...byKind.values()].flatMap(a => (all ? a : a.slice(0, 3)))]).filter((_, i) => i % of === part - 1)

const server = await preview({ preview: { port: 4199 + part, strictPort: false }, logLevel: 'error' }), base = server.resolvedUrls!.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: ['--disable-gpu'], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }) })
let bad = 0
if (shots) mkdirSync(shots, { recursive: true })
async function visit(p: Page, path: string, w: number) {
  const errs: string[] = []
  const on = (e: Error) => errs.push(e.message), con = (m: { type(): string; text(): string }) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()) }
  p.on('pageerror', on); p.on('console', con)
  await p.goto(base + path); await p.waitForSelector('main h1, main .prose h1', { timeout: 3000 }).catch(() => errs.push('no heading appeared'))
  const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('main h1').length, raw: (() => { const m = document.querySelector('main')!.cloneNode(true) as HTMLElement; m.querySelectorAll('code, pre, style').forEach(x => x.remove()); return (m.textContent!.match(/<\/?(p|strong|em|code|a|li|ul|span)\b[^>]*>|&(#\d+|amp|lt|gt|quot);/) ?? [''])[0] })(), small: [...document.querySelectorAll('main button')].filter(b => (b as HTMLElement).offsetParent && (b as HTMLElement).offsetHeight < 40).length }))
  if (r.over > 1) errs.push(`scrolls sideways by ${r.over}px at ${w}px`)
  if (r.h1 !== 1) errs.push(`${r.h1} level 1 headings`)
  if (r.raw) errs.push(`shows a raw tag: ${r.raw}`)
  if (r.small) errs.push(`${r.small} buttons shorter than 40px`)
  if (path !== '/nowhere' && await p.getByRole('heading', { name: 'There is nothing here' }).count()) errs.push('page not found')
  if (shots) { await p.waitForTimeout(400); await p.screenshot({ path: join(shots, `${path.replace(/\W+/g, '-') || 'home'}-${w}.png`), fullPage: true }) }
  p.off('pageerror', on); p.off('console', con)
  if (errs.length) { bad++; console.log(`${path} (${w}px): ${errs.join('; ')}`) }
}
// Stop at once when nothing renders at all.
const first = await browser.newPage()
await first.goto(base + '/')
if (!(await first.waitForSelector('main h1', { timeout: 5000 }).catch(() => null))) { console.log('The front page does not render'); process.exit(1) }
await first.close()
await Promise.all([1280, 375].flatMap(w => [0, 1, 2].map(async k => {
  const open = async () => (await browser.newContext({ viewport: { width: w, height: 860 } })).newPage()
  let p = await open(), n = 0
  for (const path of paths.filter((_, i) => i % 3 === k)) {
    if (++n % 40 === 0) { await p.context().close(); p = await open() }
    try { await visit(p, path, w) } catch (e) { bad++; console.log(`${path} (${w}px): ${(e as Error).message.split('\n')[0]}`); p = await open() }
  }
})))
await browser.close(); await server.close()
console.log(`${paths.length} pages at two widths, ${bad} with problems`)
process.exit(bad ? 1 : 0)
