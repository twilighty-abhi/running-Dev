/** Checks external links in content/ and the docs. Sites that refuse robots are listed but do not fail the run. */
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { files, ROOT, walk } from './content-lib.ts'

const filter = process.argv[2] ?? '', from = new Map<string, string>()
for (const f of [...files(), ...walk(ROOT + '/docs').filter(f => f.endsWith('.md'))].filter(f => f.includes(filter)))
  for (const m of readFileSync(f, 'utf8').matchAll(/https?:\/\/[^\s"'<>`\]}]+/g)) {
    let u = m[0].replace(/[.,;:]+$/, '')
    while (u.endsWith(')') && (u.match(/\)/g)?.length ?? 0) > (u.match(/\(/g)?.length ?? 0)) u = u.slice(0, -1)
    if (!/localhost|127\.0\.0\.1|example\.(com|org)|github\.com\/(example|tiffin)|helm\.ngc\.nvidia\.com|token\.actions\.githubusercontent\.com|192\.168\.|\/\/10\.|kubernetes\.default|\.\.\.|\.(internal|local)\b|\$\{?/.test(u) && !from.has(u)) from.set(u, relative(ROOT, f))
  }
const urls = [...from.keys()], dead: string[] = [], shy: string[] = []
async function check(u: string) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(u, { method, redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'Mozilla/5.0 (link check)', accept: 'text/html,*/*' } })
      if (r.ok) return
      if (method === 'GET') ([404, 410].includes(r.status) ? dead : shy).push(`${r.status} ${u}  (${from.get(u)})`)
    } catch (e) { if (method === 'GET') shy.push(`${(e as Error).name} ${u}  (${from.get(u)})`) }
  }
}
let i = 0
await Promise.all(Array.from({ length: 24 }, async () => { while (i < urls.length) await check(urls[i++]) }))
if (shy.length) console.log('Could not be checked:\n  ' + shy.join('\n  '))
if (dead.length) console.log('Dead:\n  ' + dead.join('\n  '))
console.log(`${urls.length} links, ${dead.length} dead, ${shy.length} not checkable`)
process.exit(dead.length ? 1 : 0)
