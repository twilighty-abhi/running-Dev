import index from 'virtual:rd-index'
import type { Index, Part } from './types.ts'

const lessons = import.meta.glob('../content/lessons/**/*.md')
const stories = import.meta.glob('../content/stories/*.yaml')
const incidents = import.meta.glob('../content/incidents/*.yaml')
const replays = import.meta.glob('../content/replays/*.yaml')
const blueprints = import.meta.glob('../content/blueprints/*.yaml')
const companies = import.meta.glob('../content/companies/*.md')
const capstones = import.meta.glob('../content/capstones/*.md')
const cheatsheets = import.meta.glob('../content/cheatsheets/*.yaml')
export const load = {
  lesson: (id: string) => lessons[`../content/lessons/${id}.md`],
  story: (id: string) => stories[`../content/stories/${id}.yaml`],
  incident: (id: string) => incidents[`../content/incidents/${id}.yaml`],
  replay: (id: string) => replays[`../content/replays/${id}.yaml`],
  blueprint: (id: string) => blueprints[`../content/blueprints/${id}.yaml`],
  company: (id: string) => companies[`../content/companies/${id}.md`],
  capstone: (id: string) => capstones[`../content/capstones/${id}.md`],
  cheatsheet: (id: string) => cheatsheets[`../content/cheatsheets/${id}.yaml`],
  models: () => import('../content/models.yaml'),
}
export const idx: Index = index
export const parts: Part[] = idx.course.parts
export const partOf = (id: string) => parts.find(p => p.id === id)
/** Lessons of a part that are written, in course order. */
export const lessonsOf = (p: Part) => p.lessons.map(s => `${p.id}/${s}`).filter(id => idx.lessons[id])
export const allLessons = parts.flatMap(lessonsOf)
export const written = parts.filter(p => lessonsOf(p).length)
export const byPart = <T extends { part: string; order?: number }>(r: Record<string, T>, part?: string) =>
  Object.entries(r).filter(([, e]) => !part || e.part === part).sort((a, b) => (a[1].order ?? 99) - (b[1].order ?? 99) || a[0].localeCompare(b[0]))

export function progress(p: Part, done: Record<string, number>) {
  const ids = lessonsOf(p), n = ids.filter(id => done[`learn/${id}`]).length
  return { n, of: ids.length, learned: ids.length > 0 && n / ids.length >= 0.7 }
}
export const nextLesson = (done: Record<string, number>) => {
  const last = Object.entries(done).filter(([k]) => k.startsWith('learn/')).sort((a, b) => b[1] - a[1])[0]?.[0].slice(6)
  const from = last ? allLessons.indexOf(last) + 1 : 0
  return [...allLessons.slice(from), ...allLessons.slice(0, from)].find(id => !done[`learn/${id}`])
}
