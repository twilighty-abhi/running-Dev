/** Checks the code in lessons with the tools that would run it.
 *  A block is checked when its fence is tagged: yaml kubernetes, yaml github-actions, yaml prometheus-rules, dockerfile.
 *  Every bash, json, yaml and python block is at least parsed. Tools come from PATH or, failing that, from Docker. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { parseAllDocuments } from 'yaml'
import { files, idOf, ROOT } from './content-lib.ts'

const filter = process.argv.slice(2).find(a => !a.startsWith('--')) ?? '', need = process.argv.includes('--require-tools')
const TOOLS = {
  kubernetes: { dir: 'k8s', image: 'ghcr.io/yannh/kubeconform:v0.7.0', bin: 'kubeconform', args: (d: string) => ['-strict', '-ignore-missing-schemas', '-output', 'text', d], ext: 'yaml' },
  'github-actions': { dir: '.github/workflows', image: 'rhysd/actionlint:1.7.7', bin: 'actionlint', args: () => ['-no-color', '-shellcheck=', '-pyflakes='], ext: 'yml' },
  'prometheus-rules': { dir: 'rules', image: 'prom/prometheus:v3.5.0', bin: 'promtool', args: (d: string, l: string[]) => ['check', 'rules', ...l.map(f => `${d}/${f}`)], ext: 'yaml' },
  dockerfile: { dir: 'docker', image: 'hadolint/hadolint:v2.12.0', bin: 'hadolint', args: (d: string, l: string[]) => ['hadolint', '--failure-threshold', 'error', '--no-color', ...l.map(f => `${d}/${f}`)], ext: 'Dockerfile' },
} as const
type Kind = keyof typeof TOOLS
let bad = 0, count = 0
const say = (where: string, m: string) => { bad++; console.log(`error  ${where}: ${m}`) }
const has = (c: string, ...a: string[]) => spawnSync(c, a, { stdio: 'ignore' }).status === 0
const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'rd-config-'))), sets: Partial<Record<Kind, Map<string, string>>> = {}

for (const f of files().filter(f => f.endsWith('.md') && f.includes(filter))) {
  const src = readFileSync(f, 'utf8'), at = relative(ROOT, f); let i = 0
  for (const m of src.matchAll(/^```([a-z]+)([^\n]*)\n([\s\S]*?)^```$/gm)) {
    const [, lang, tags, code] = m, line = src.slice(0, m.index).split('\n').length, where = `${at}:${line}`
    if (['predict', 'scene', 'size', 'widget', 'note', 'rubric', 'reveal', 'text'].includes(lang)) continue
    i++; count++
    if (lang === 'yaml' && !/\{\{/.test(code)) for (const d of parseAllDocuments(code)) if (d.errors.length) say(where, d.errors[0].message.split('\n')[0])
    if (lang === 'json') try { JSON.parse(code) } catch (e) { say(where, (e as Error).message) }
    if (lang === 'bash') { const r = spawnSync('bash', ['-n'], { input: code, encoding: 'utf8' }); if (r.status) say(where, r.stderr.split('\n')[0]) }
    if (lang === 'python') { const r = spawnSync('python3', ['-I', '-c', 'import ast,sys; ast.parse(sys.stdin.read())'], { input: code, encoding: 'utf8' }); if (r.status) say(where, r.stderr.trim().split('\n').at(-1) ?? 'does not parse') }
    const kind = (Object.keys(TOOLS) as Kind[]).find(k => tags.split(/\s+/).includes(k)) ?? (lang === 'dockerfile' ? 'dockerfile' : undefined)
    if (!kind) continue
    const t = TOOLS[kind], name = `${idOf(f).id.replace(/\W/g, '-')}-${i}.${t.ext}`
    mkdirSync(join(tmp, t.dir), { recursive: true }); writeFileSync(join(tmp, t.dir, name), code); (sets[kind] ??= new Map()).set(name, where)
  }
}
const docker = has('docker', 'info')
if (sets['github-actions']) spawnSync('git', ['init', '-q'], { cwd: tmp })
for (const [k, list] of Object.entries(sets) as [Kind, Map<string, string>][]) {
  const t = TOOLS[k], names = [...list.keys()], local = has(t.bin, t.bin === 'kubeconform' ? '-v' : '--version')
  if (!local && !docker) { console.log(`skipped ${names.length} ${k} blocks: no ${t.bin} and no Docker`); if (need) bad++; continue }
  const args = t.args(t.dir, names), r = local
    ? spawnSync(t.bin, args[0] === t.bin ? args.slice(1) : [...args], { cwd: tmp, encoding: 'utf8' })
    // As the current user: some images run as another one, which cannot read a private temporary folder on Linux.
    : spawnSync('docker', ['run', '--rm', '--quiet', '--user', `${process.getuid!()}:${process.getgid!()}`, '-v', `${tmp}:/w:ro`, '-w', '/w', ...(k === 'prometheus-rules' ? ['--entrypoint', 'promtool'] : []), t.image, ...args], { encoding: 'utf8' })
  let out = (r.stdout + r.stderr).trim(); for (const [n, w] of list) out = out.replaceAll(n, w)
  if (r.status) { bad++; console.log(`error  ${k}:\n${out.split('\n').slice(0, 40).join('\n')}`) } else console.log(`${names.length} ${k} blocks pass ${t.bin}`)
}
rmSync(tmp, { recursive: true, force: true })
console.log(`${count} code blocks, ${bad} problems`)
process.exit(bad ? 1 : 0)
