/** Reads and renders everything under content/. Used by the Vite plugin and by the validators. */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { Marked } from 'marked'
import { createHighlighter } from 'shiki'
import { parse } from 'yaml'

export const ROOT = join(import.meta.dirname, '..')
export const CONTENT = join(ROOT, 'content')

export const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(f => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

/** content/lessons/safe-delivery/canary-size.md -> { kind: 'lessons', id: 'safe-delivery/canary-size' } */
export function idOf(file: string) {
  const rel = relative(CONTENT, file).replaceAll('\\', '/')
  const [kind, ...rest] = rel.split('/')
  return { kind, id: rest.join('/').replace(/\.(md|yaml)$/, '') }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>|&\w+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const LANGS = ['yaml', 'bash', 'hcl', 'dockerfile', 'python', 'go', 'sql', 'json', 'toml', 'ini', 'typescript', 'nginx', 'diff', 'rust', 'promql'] as const
const hl = await createHighlighter({ themes: ['vesper'], langs: LANGS.filter(l => l !== 'promql') })
const ALIAS: Record<string, string> = { yml: 'yaml', sh: 'bash', shell: 'bash', terraform: 'hcl', ts: 'typescript', docker: 'dockerfile', py: 'python', promql: 'sql', conf: 'ini' }

/** Info string: language, then optional tags used by the config checker, e.g. ```yaml kubernetes */
function code(text: string, info = '') {
  const [raw = '', ...tags] = info.split(/\s+/)
  const lang = ALIAS[raw] ?? raw
  const title = info.match(/title="([^"]+)"/)?.[1]
  const known = (LANGS as readonly string[]).includes(lang) && lang !== 'promql'
  const html = known
    ? hl.codeToHtml(text, { lang, theme: 'vesper', colorReplacements: { '#8b8b8b94': '#a0a0a0', '#101010': '#0d0d0d' } })
    : `<pre tabindex="0"><code>${esc(text)}</code></pre>`
  void tags
  return `<figure class="code">${title ? `<figcaption>${esc(title)}</figcaption>` : ''}${html}</figure>`
}

const md = new Marked({
  gfm: true,
  renderer: {
    code: ({ text, lang }) => code(text, lang),
    html: ({ text }) => esc(text),
    heading({ tokens, depth }) {
      const t = this.parser.parseInline(tokens)
      return `<h${depth} id="${slug(t)}">${t}</h${depth}>`
    },
    table(t) {
      const cell = (c: { tokens: never[] }) => this.parser.parseInline(c.tokens)
      const head = t.header.map(c => cell(c as never))
      return `<div class="scroll"><table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${t.rows
        .map(r => `<tr>${r.map((c, i) => (i ? `<td data-l="${esc(head[i].replace(/<[^>]+>/g, ''))}">${cell(c as never)}</td>` : `<th scope="row">${cell(c as never)}</th>`)).join('')}</tr>`)
        .join('')}</tbody></table></div>`
    },
  },
})
export const mdBlock = (s: string) => md.parse(s, { async: false }) as string
export const mdInline = (s: string) => md.parseInline(s, { async: false }) as string

/** Fenced blocks that become interactive parts of a lesson instead of code. */
const SPECIAL = ['predict', 'scene', 'size', 'widget', 'note', 'rubric', 'reveal'] as const
export type Segment = { t: 'html'; html: string } | { t: (typeof SPECIAL)[number]; data: any }

export function parseLesson(src: string) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) throw new Error('missing front matter')
  const meta = parse(m[1])
  const segs: Segment[] = []
  let buf: string[] = []
  const flush = () => { if (buf.join('').trim()) segs.push({ t: 'html', html: mdBlock(buf.join('\n')) }); buf = [] }
  const lines = m[2].split('\n')
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(/^```(\w+)\s*$/)
    if (open && (SPECIAL as readonly string[]).includes(open[1])) {
      const body: string[] = []
      while (++i < lines.length && lines[i] !== '```') body.push(lines[i])
      flush()
      const raw = body.join('\n')
      segs.push({ t: open[1] as never, data: renderYaml(open[1] === 'note' || open[1] === 'reveal' ? { text: raw } : open[1] === 'widget' ? { id: raw.trim() } : parse(raw)) })
    } else if (lines[i].startsWith('```')) {
      buf.push(lines[i])
      while (++i < lines.length) { buf.push(lines[i]); if (lines[i].startsWith('```')) break }
    } else buf.push(lines[i])
  }
  flush()
  const body = m[2]
  const heads = [...body.replace(/```[\s\S]*?```/g, '').matchAll(/^## (.+)$/gm)].map(x => x[1].replace(/[`*]/g, ''))
  return { meta: renderYaml(meta), segs, heads, body, rawMeta: meta }
}

/** YAML keys whose text is Markdown. Block keys may hold paragraphs; inline keys hold one line. */
const BLOCK = new Set(['text', 'body', 'brief', 'explain', 'idea', 'example', 'happened', 'outcome', 'assumes', 'lesson', 'trigger'])
const INLINE = new Set(['why', 'what', 'q', 'def', 'note', 'takeaway', 'summary', 'ask', 'small', 'medium', 'large', 'howTo', 'whenToUse', 'pitfalls', 'watch', 'thinking', 'must', 'causes', 'changed', 'unsure', 'fact', 'oneLine', 'items', 'cells'])
export function renderYaml(v: any, key = ''): any {
  if (typeof v === 'string') return BLOCK.has(key) ? mdBlock(v) : INLINE.has(key) ? mdInline(v) : v
  if (Array.isArray(v)) return v.map(x => renderYaml(x, key))
  if (v && typeof v === 'object') return v instanceof Date ? v.toISOString().slice(0, 10) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, renderYaml(x, k)]))
  return v
}

export const readYaml = (f: string) => parse(readFileSync(f, 'utf8'))
/** LENIENT=1 skips files that cannot be read yet, for local work while others are writing. CI never sets it. */
const readable = (f: string) => { if (!process.env.LENIENT) return true; try { const s = readFileSync(f, 'utf8'); if (f.endsWith('.md')) parseLesson(s); else parse(s); return true } catch { return false } }
export const files = () => walk(CONTENT).filter(f => /\.(md|yaml)$/.test(f) && !/\/_/.test(f) && readable(f))

/** The light index that every page can use: no bodies. */
export function buildIndex() {
  const strip = (h = '') => String(h).replace(/<[^>]+>/g, '')
  const raw = readYaml(join(CONTENT, 'course.yaml'))
  const course = { parts: raw.parts.map((p: any) => ({ id: p.id, title: p.title, summary: mdInline(p.summary), topics: p.topics, lessons: Object.keys(p.plan) })) }
  const out: any = { course, lessons: {}, stories: {}, incidents: {}, replays: {}, blueprints: {}, companies: {}, capstones: {}, cheatsheets: [], glossary: [] }
  const search: { u: string; k: string; t: string; s: string }[] = []
  for (const f of files()) {
    const { kind, id } = idOf(f)
    const src = readFileSync(f, 'utf8')
    if (kind === 'lessons') {
      const { meta, heads } = parseLesson(src)
      out.lessons[id] = { title: meta.title, summary: meta.summary, level: meta.level, minutes: meta.minutes, check: (meta.check ?? []).length }
      search.push({ u: `/learn/${id}`, k: 'Lesson', t: meta.title, s: `${strip(meta.summary)} ${heads.join(' ')} ${(meta.terms ?? []).join(' ')}` })
    } else if (kind === 'companies' || kind === 'capstones') {
      const { meta, heads } = parseLesson(src)
      out[kind][id] = { title: meta.title, summary: meta.summary, order: meta.order ?? 99, time: meta.time }
      search.push({ u: `/${kind}/${id}`, k: kind === 'companies' ? 'Company' : 'Capstone', t: meta.title, s: `${strip(meta.summary)} ${heads.join(' ')}` })
    } else if (['stories', 'incidents', 'replays', 'blueprints'].includes(kind)) {
      const y = renderYaml(parse(src))
      out[kind][id] = { title: y.title, summary: y.summary, part: y.part, minutes: y.minutes, level: y.level, order: y.order, date: y.date, org: y.org, steps: (y.steps ?? y.stages ?? []).length }
      const [u, k] = ({ stories: ['/stories/', 'Story'], incidents: ['/incidents/', 'Incident'], replays: ['/replays/', 'Real outage'], blueprints: ['/blueprints/', 'Blueprint'] } as any)[kind]
      search.push({ u: u + id, k, t: y.title, s: strip(y.summary) })
    } else if (kind === 'cheatsheets') {
      out.cheatsheets.push(id)
    } else if (kind === 'glossary') {
      for (const t of parse(src)) search.push({ u: `/glossary#${slug(t.term)}`, k: 'Term', t: t.term, s: strip(mdInline(t.def)) })
    }
  }
  return { index: out, search }
}
