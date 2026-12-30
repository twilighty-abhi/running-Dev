/** Validates everything under content/. Usage: node scripts/check-content.ts [path-filter] [--strict] */
import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parse } from 'yaml'
import { CONTENT, files, idOf, LANGS, parseLesson, readYaml, ROOT } from './content-lib.ts'
import { frames, px } from '../src/scene/geometry.ts'
import { glyph, tall } from '../src/scene/glyphs.ts'
import { drills } from '../src/drills/index.ts'
import { sims } from '../src/sims/index.ts'
import type { Scene } from '../src/types.ts'

const filter = process.argv.slice(2).find(a => !a.startsWith('--')) ?? '', strict = process.argv.includes('--strict')
let errors = 0, warnings = 0
const seenAt = (f: string) => relative(ROOT, f)
/** A filter matches part of the path, or the `part` that a story, decision, outage or blueprint belongs to. */
const partCache = new Map<string, boolean>()
const wanted = (f: string) => { if (!filter || f.includes(filter)) return true; if (!f.endsWith('.yaml')) return false; if (!partCache.has(f)) { let ok = false; try { ok = new RegExp(`^part: ${filter}$`, 'm').test(readFileSync(f, 'utf8')) } catch { /* not a file */ } partCache.set(f, ok) } return partCache.get(f)! }
const err = (f: string, m: string) => { if (wanted(f)) { errors++; console.log(`error  ${seenAt(f)}: ${m}`) } }
const warn = (f: string, m: string) => { if (wanted(f)) { warnings++; console.log(`warn   ${seenAt(f)}: ${m}`) } }

const LEVELS = ['recap', 'operate', 'diagnose', 'design', 'expert'], course = readYaml(join(CONTENT, 'course.yaml')), partIds = course.parts.map((p: any) => p.id)
const planned = new Set<string>(course.parts.flatMap((p: any) => Object.keys(p.plan).map(s => `${p.id}/${s}`)))
const models = readYaml(join(CONTENT, 'models.yaml')), modelIds = new Set(models.map((m: any) => m.id))
const all = files(), exists = new Set(all.map(f => { const { kind, id } = idOf(f); return `${kind}/${id}` }))
const catalogSrc = readFileSync(join(ROOT, 'src/labs/catalog.ts'), 'utf8'), labIds = [...catalogSrc.matchAll(/\bid: '([^']+)'/g)].map(m => m[1])
const widgetIds = [...readFileSync(join(ROOT, 'src/widgets/index.tsx'), 'utf8').matchAll(/'([\w-]+)': lazy/g)].map(m => m[1])
const ROUTES = new Set(['/', '/course', '/practice', '/incident', '/record', '/review', '/about', '/toolkit', '/glossary', '/companies', '/capstones'])
const linkOk = (u: string) => {
  const p = u.split(/[#?]/)[0], [, a, b, c] = p.split('/')
  if (ROUTES.has(p)) return true
  if (a === 'learn') return planned.has(`${b}/${c}`)
  if (a === 'course') return partIds.includes(b)
  if (a === 'labs') return labIds.includes(b)
  if (a === 'drills') return drills.some(d => d.id === b)
  if (a === 'incident') return sims.some(s => s.id === b)
  return ['stories', 'incidents', 'replays', 'blueprints', 'companies', 'capstones', 'cheatsheets'].includes(a) && exists.has(`${a}/${b}`)
}

/** Writing rules that a script can check. The rest is in docs/AUTHORING.md. */
const AVOID = [/\bdelve\b/i, /\bseamless/i, /\bleverag(e|es|ing)\b/i, /\brobust\b/i, /\bgame[- ]chang/i, /\bin today's\b/i, /\bit'?s important to note\b/i, /\bin conclusion\b/i, /\bunlock(s|ing)? the\b/i, /\bcutting-edge\b/i, /\bnot just\b/i, /\bsupercharge/i, /\blandscape\b/i]
const FAKE = [/\bwhen I (was|worked|ran|managed)\b/i, /\b(my|our) (team|company|years)\b/i, /\bI('ve| have) (seen|been|run|worked)\b/i, /\bin my (experience|career)\b/i]
function prose(f: string, text: string) {
  const plain = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '')
  if (/[—–]/.test(plain.replace(/\d–\d/g, ''))) err(f, 'uses a long dash; write two sentences or use a comma')
  if (/\p{Extended_Pictographic}/u.test(plain)) err(f, 'uses an emoji')
  for (const r of AVOID) { const m = plain.match(r); if (m) warn(f, `avoid "${m[0]}"`) }
  for (const r of FAKE) { const m = plain.match(r); if (m) err(f, `claims personal experience: "${m[0]}"`) }
  if (/TODO|FIXME|\bTK\b|lorem ipsum/i.test(plain)) err(f, 'has unfinished text')
  for (const m of text.matchAll(/\]\((\/[^)\s]*)\)/g)) if (!linkOk(m[1])) err(f, `link to ${m[1]} goes nowhere`)
}
const deep = (v: any): string => (typeof v === 'string' ? v + '\n' : Array.isArray(v) ? v.map(deep).join('') : v && typeof v === 'object' && !(v instanceof Date) ? Object.entries(v).filter(([k]) => k !== 'url').map(([, x]) => deep(x)).join('') : '')

function question(f: string, q: any, at: string) {
  if (!q?.q || !q?.why || !Array.isArray(q?.options)) return err(f, `${at}: needs q, options and why`)
  if (q.options.length < 3 || q.options.length > 5) err(f, `${at}: needs 3 to 5 options`)
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) err(f, `${at}: answer must be an option number from 0`)
  if (q.options.some((o: any) => typeof o !== 'string')) err(f, `${at}: every option must be text (quote numbers and yes/no)`)
  const len = q.options.map((o: any) => String(o).length), others = len.filter((_: number, i: number) => i !== q.answer)
  if (len[q.answer] > 1.8 * Math.max(...others) && len[q.answer] > 40) warn(f, `${at}: the right answer is much longer than the others`)
}
function sources(f: string, list: any, min = 1) {
  if (!Array.isArray(list) || list.length < min) return err(f, `needs at least ${min} source${min > 1 ? 's' : ''}`)
  list.forEach((s: any, i: number) => { if (!s?.title || !/^https?:\/\/\S+$/.test(s?.url ?? '')) err(f, `source ${i + 1} needs a title and a full URL`) })
}
const dateOf = (v: any) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''))
function verified(f: string, v: any) {
  const d = dateOf(v)
  if (!/^\d{4}-\d\d-\d\d$/.test(d)) return err(f, 'needs verified: YYYY-MM-DD')
  if ((Date.now() - Date.parse(d)) / 864e5 > 300) warn(f, `was last verified on ${d}; check it again`)
}
function scene(f: string, s: Scene, at: string) {
  const list = Object.entries(s.nodes ?? {})
  if (!list.length) return err(f, `${at}: scene has no nodes`)
  for (const [id, n] of list) {
    if (n.k !== 'area' && n.k !== 'text' && !(n.k in glyph)) err(f, `${at}: ${id} has unknown kind "${n.k}"`)
    if (!Array.isArray(n.at) || n.at.length !== 2 || n.at.some(v => typeof v !== 'number')) { err(f, `${at}: ${id} needs at: [column, row]`); continue }
    if (n.at[0] < 0 || n.at[0] > 14 || n.at[1] < 0 || n.at[1] > 17) err(f, `${at}: ${id} is off the board (columns 0 to 14, rows 0 to 17)`)
    if ((n.n?.length ?? 0) > 22) err(f, `${at}: name of ${id} is longer than 22 characters`)
    if ((n.sub?.length ?? 0) > 24 || (n.tag?.length ?? 0) > 24) err(f, `${at}: sub or tag of ${id} is longer than 24 characters`)
    if (n.s && !['ok', 'hot', 'down', 'slow', 'off', 'ghost'].includes(n.s)) err(f, `${at}: ${id} has unknown state "${n.s}"`)
  }
  const things = list.filter(([, n]) => n.k !== 'area' && Array.isArray(n.at))
  things.forEach(([a, x], i) => things.slice(i + 1).forEach(([b, y]) => {
    const p = px(x.at), q = px(y.at), dx = Math.abs(p.x - q.x), dy = Math.abs(p.y - q.y), [up, low] = p.y <= q.y ? [x, y] : [y, x]
    const room = (up.sub || up.tag || (up.s && up.s !== 'ok') ? 74 : 56) + tall(low.k)
    if (dx < 105 && dy < room) err(f, `${at}: ${a} and ${b} overlap (keep 2 columns apart, or ${Math.ceil((room / 30) * 2) / 2} rows)`)
  }))
  for (const l of s.links ?? []) {
    if (!Array.isArray(l) || !s.nodes[l[0]] || !s.nodes[l[1]]) err(f, `${at}: link ${JSON.stringify(l)} joins something that is not there`)
    if (l[2] && !['flow', 'bad', 'cut', 'idle', 'dash', 'back'].includes(l[2])) err(f, `${at}: unknown link kind "${l[2]}"`)
  }
}
/** Links are checked before patching, because patch() drops the broken ones silently. */
const sequence = (f: string, base: Scene, steps: any[]) => {
  if (!base?.nodes) return err(f, 'needs a scene with nodes')
  scene(f, base, 'scene')
  const fr = frames(base, steps)
  steps.forEach((s, i) => { scene(f, s.links ? { nodes: fr[i].nodes, links: s.links } : fr[i], `step ${i + 1}`) })
}
const need = (f: string, o: any, keys: string[]) => { for (const k of keys) if (o?.[k] === undefined || o[k] === '' || o[k] === null) err(f, `needs ${k}`) }
const partOk = (f: string, p: any) => { if (!partIds.includes(p)) err(f, `unknown part "${p}"`) }
const lessonsOk = (f: string, l: any) => { for (const x of l ?? []) if (!planned.has(x)) err(f, `unknown lesson "${x}"`) }

const words: Record<string, number> = {}
for (const f of all) {
  const { kind, id } = idOf(f), src = readFileSync(f, 'utf8')
  try {
    if (kind === 'capstones') {
      const { rawMeta: m, segs, body } = parseLesson(src)
      prose(f, body + deep(m)); need(f, m, ['title', 'summary', 'time', 'order'])
      const r = segs.find(s => s.t === 'rubric'); if (!r || r.t !== 'rubric' || !(r.data.must?.length >= 5)) err(f, 'needs a rubric with at least 5 points'); if (!segs.some(s => s.t === 'reveal')) err(f, 'needs a reveal block with a strong answer')
    } else if (kind === 'lessons' || kind === 'companies') {
      const { rawMeta: m, segs, body, heads } = parseLesson(src)
      prose(f, body + deep(m)); need(f, m, ['title', 'summary']); verified(f, m.verified); sources(f, m.sources, kind === 'lessons' ? 2 : 3)
      const n = body.replace(/```[\s\S]*?```/g, '').split(/\s+/).length; words[`${kind}/${id}`] = n
      if (/^# /m.test(body.replace(/```[\s\S]*?```/g, ''))) err(f, 'uses a level 1 heading; the title is the heading')
      if (new Set(heads).size !== heads.length) err(f, 'has two headings with the same text')
      for (const c of body.matchAll(/^```(\w+)/gm)) if (!(LANGS as readonly string[]).includes(c[1]) && !['predict', 'scene', 'size', 'widget', 'note', 'rubric', 'reveal', 'text', 'sh', 'yml', 'terraform'].includes(c[1])) warn(f, `code language "${c[1]}" is not highlighted`)
      segs.forEach((s, i) => { if (s.t === 'scene') scene(f, s.data, `scene ${i}`); if (s.t === 'predict') question(f, s.data, 'predict'); if (s.t === 'widget' && !widgetIds.includes(s.data.id)) err(f, `unknown widget "${s.data.id}"`); if (s.t === 'size') need(f, s.data, ['small', 'medium', 'large']) })
      if (kind === 'lessons') {
        if (!planned.has(id)) err(f, 'is not in content/course.yaml')
        if (!LEVELS.includes(m.level)) err(f, `level must be one of ${LEVELS.join(', ')}`)
        if (!(m.minutes >= 3 && m.minutes <= 25)) err(f, 'minutes must be 3 to 25')
        if (!Array.isArray(m.check) || m.check.length < 2) err(f, 'needs at least 2 check questions'); else m.check.forEach((q: any, i: number) => question(f, q, `check ${i + 1}`))
        for (const x of m.models ?? []) if (!modelIds.has(x)) err(f, `unknown thinking model "${x}"`)
        if (m.next && !linkOk(m.next)) err(f, `next: ${m.next} goes nowhere`)
        if (!segs.some(s => s.t === 'predict')) err(f, 'needs a predict block, so the reader commits before the answer')
        if (!segs.some(s => s.t === 'size')) err(f, 'needs a size block')
        if (!heads.some(h => /bites|goes wrong|breaks|fails|catch|traps?|limits/i.test(h))) warn(f, 'has no section on where it goes wrong')
        if (!heads.some(h => /ignore|when not|skip/i.test(h))) warn(f, 'has no section on when to ignore it')
        if (n < 350) err(f, `is too thin (${n} words)`); if (n > 1700) warn(f, `is long (${n} words); consider splitting it`)
      }
    } else {
      const y = parse(src); prose(f, deep(y))
      if (kind === 'stories') {
        need(f, y, ['title', 'summary', 'minutes', 'level', 'takeaway', 'note', 'steps']); partOk(f, y.part); lessonsOk(f, y.lessons)
        if (y.steps.length < 6 || y.steps.length > 14) err(f, 'needs 6 to 14 steps')
        if (!y.steps.some((s: any) => s.ask)) err(f, 'needs at least one ask, so the reader predicts something')
        const ms = new Set((y.metrics ?? []).map((m: any) => m.id))
        y.steps.forEach((s: any, i: number) => { need(f, s, ['short', 'title', 'text']); if (s.short?.length > 16) err(f, `step ${i + 1}: short is longer than 16 characters`); if (s.ask) question(f, s.ask, `step ${i + 1}`); for (const k of [...Object.keys(s.metrics ?? {}), ...(s.bad ?? [])]) if (!ms.has(k)) err(f, `step ${i + 1}: unknown metric "${k}"`) })
        sequence(f, y.scene, y.steps); if (y.sources) { sources(f, y.sources); verified(f, y.verified) }
      } else if (kind === 'incidents') {
        need(f, y, ['title', 'summary', 'minutes', 'level', 'brief', 'ask', 'metrics', 'options', 'thinking', 'takeaway']); partOk(f, y.part); lessonsOk(f, y.lessons)
        if (y.options.length < 3 || y.options.length > 5) err(f, 'needs 3 to 5 options')
        if (y.options.filter((o: any) => o.verdict === 'best').length !== 1) err(f, 'needs exactly one best option')
        const ms = new Set(y.metrics.map((m: any) => m.id))
        scene(f, y.scene, 'scene')
        y.options.forEach((o: any, i: number) => { need(f, o, ['text', 'verdict', 'title', 'why']); for (const k of Object.keys(o.metrics ?? {})) if (!ms.has(k)) err(f, `option ${i + 1}: unknown metric "${k}"`); const nodes = frames(y.scene, [o])[0].nodes; scene(f, { nodes, links: o.links }, `option ${i + 1}`) })
      } else if (kind === 'replays') {
        need(f, y, ['title', 'org', 'date', 'summary', 'minutes', 'level', 'impact', 'trigger', 'causes', 'changed', 'lesson', 'atYourSize', 'steps']); partOk(f, y.part); verified(f, y.verified); sources(f, y.sources)
        if (y.steps.length < 6) err(f, 'needs at least 6 steps')
        if (!y.steps.some((s: any) => s.decide)) err(f, 'needs at least one decision')
        if (y.impact.length < 2) err(f, 'needs 2 or 3 impact numbers')
        need(f, y.atYourSize, ['small', 'medium', 'large'])
        y.steps.forEach((s: any, i: number) => {
          need(f, s, ['t', 'title', 'text']); if (!s.sources?.length && !s.decide) err(f, `step ${i + 1}: every fact needs a source number`)
          for (const n of s.sources ?? []) if (!y.sources?.[n - 1]) err(f, `step ${i + 1}: source ${n} does not exist`)
          if (s.decide) { if (s.decide.options.filter((o: any) => o.right).length !== 1) err(f, `step ${i + 1}: needs exactly one right option`); s.decide.options.forEach((o: any) => need(f, o, ['text', 'why'])) }
        })
      } else if (kind === 'blueprints') {
        need(f, y, ['title', 'summary', 'assumes', 'thinking']); partOk(f, y.part); lessonsOk(f, y.lessons); sequence(f, y.scene, y.stages)
        y.stages.forEach((s: any, i: number) => { need(f, s, ['title', 'users', 'text', 'cost', 'page', 'skip', 'watch']); if (i && !s.trigger) err(f, `stage ${i + 1}: needs a trigger, the pain that forced it`) })
        for (const n of Object.values(frames(y.scene, y.stages).at(-1)!.nodes)) if (n.part) partOk(f, n.part)
      } else if (kind === 'cheatsheets') {
        partOk(f, id); need(f, y, ['title', 'sections']); for (const s of y.sections) { need(f, s, ['title']); if (!s.table && !s.items && !s.numbers) err(f, `section "${s.title}" is empty`); for (const r of s.table?.cells ?? []) if (r.length !== s.table.head.length) err(f, `section "${s.title}": a row has the wrong number of cells`) }
      } else if (kind === 'glossary') {
        partOk(f, id); for (const t of y) { need(f, t, ['term', 'def']); if (t.def?.length > 320) warn(f, `"${t.term}" is long`) }
      }
    }
  } catch (e) { err(f, `cannot be read: ${(e as Error).message.split('\n')[0]}`) }
}
const terms = new Map<string, string>()
for (const f of all.filter(f => idOf(f).kind === 'glossary')) for (const t of readYaml(f) ?? []) { const k = String(t.term).toLowerCase(); if (terms.has(k)) err(f, `"${t.term}" is already defined in ${terms.get(k)}`); else terms.set(k, idOf(f).id) }
for (const s of sims) { if (!partIds.includes(s.part)) err('src/sims/' + s.id, `unknown part ${s.part}`); if (s.lesson && !planned.has(s.lesson)) err('src/sims/' + s.id, `unknown lesson ${s.lesson}`) }

const count = (k: string) => [...exists].filter(x => x.startsWith(k + '/')).length
console.log(`${count('lessons')} of ${planned.size} lessons, ${count('stories')} stories, ${count('incidents')} decisions, ${count('replays')} real outages, ${sims.length} live incidents, ${labIds.length} labs, ${drills.length} drills, ${terms.size} terms`)
console.log(`${errors} errors, ${warnings} warnings`)
if (errors || (strict && warnings)) process.exit(1)
