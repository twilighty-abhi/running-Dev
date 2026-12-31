/** Content contracts. Authoring rules and examples: docs/AUTHORING.md. Checked by scripts/check-content.ts. */
export type Html = string
export type Level = 'recap' | 'operate' | 'diagnose' | 'design' | 'expert'
export interface Source { title: string; url: string; note?: string }
export interface Question { q: Html; options: string[]; answer: number; why: Html }

/* ---- Scenes ---- */
export type NodeKind =
  | 'people' | 'person' | 'phone' | 'server' | 'vm' | 'pod' | 'node' | 'lb' | 'cdn' | 'gate' | 'db' | 'cache' | 'queue' | 'bucket' | 'box'
  | 'monitor' | 'repo' | 'pipeline' | 'registry' | 'dns' | 'key' | 'switch' | 'gpu' | 'model' | 'control' | 'disk' | 'flag' | 'bill' | 'area' | 'text'
/** ok (default), hot (overloaded), down (failed), slow, off (standby), ghost (planned or gone) */
export type NodeState = 'ok' | 'hot' | 'down' | 'slow' | 'off' | 'ghost'
export interface SceneNode { k: NodeKind; at: [number, number]; n?: string; sub?: string; s?: NodeState; tag?: string; size?: [number, number]; about?: Html; part?: string }
/** flow: packets travel from a to b. bad: they fail. cut: the wire is broken. idle: a plain wire. dash: planned or asynchronous. */
export type LinkKind = 'flow' | 'bad' | 'cut' | 'idle' | 'dash' | 'back'
export type SceneLink = [from: string, to: string, kind?: LinkKind]
export interface Scene { nodes: Record<string, SceneNode>; links?: SceneLink[] }

/* ---- Content files ---- */
export type Segment =
  | { t: 'html'; html: Html }
  | { t: 'predict'; data: Question }
  | { t: 'scene'; data: Scene & { caption?: string } }
  | { t: 'size'; data: { small: Html; medium: Html; large: Html } }
  | { t: 'widget'; data: { id: string } }
  | { t: 'note' | 'reveal'; data: { text: Html } }
  | { t: 'rubric'; data: { must: Html[] } }
export interface LessonFile {
  meta: { title: string; summary: Html; level: Level; minutes: number; verified: string; applies?: string; check: Question[]; models?: string[]; next?: string; sources: Source[] }
  segs: Segment[]; heads: string[]
}
export interface Metric { id: string; label: string }
export interface StoryStep { short: string; title: string; text: Html; set?: Record<string, Partial<SceneNode> | null>; links?: SceneLink[]; metrics?: Record<string, string>; bad?: string[]; ask?: Question }
export interface StoryFile { title: string; summary: Html; part: string; minutes: number; level: Level; metrics?: Metric[]; scene: Scene; steps: StoryStep[]; takeaway: Html; note: Html; lessons?: string[]; sources?: Source[]; verified?: string }
export interface Option { text: Html; verdict: 'best' | 'ok' | 'bad'; title: string; why: Html; set?: Record<string, Partial<SceneNode> | null>; links?: SceneLink[]; metrics?: Record<string, string> }
export interface IncidentFile { title: string; summary: Html; part: string; minutes: number; level: Level; brief: Html; ask: Html; metrics: (Metric & { v: string; bad?: boolean })[]; scene: Scene; options: Option[]; thinking: Html[]; takeaway: Html; lessons?: string[]; sources?: Source[] }
export interface Beat { t: string; title: string; text: Html; decide?: { ask: Html; options: { text: Html; right?: boolean; why: Html }[] }; sources?: number[] }
export interface ReplayFile { title: string; org: string; date: string; summary: Html; minutes: number; level: Level; part: string; impact: { n: string; what: string }[]; steps: Beat[]; trigger: Html; causes: Html[]; changed: Html; lesson: Html; atYourSize: { small: Html; medium: Html; large: Html }; sources: Source[]; unsure?: Html; verified: string }
export interface Stage { title: string; users: string; trigger?: Html; text: Html; cost: string; page: string; skip: string; set?: Record<string, Partial<SceneNode> | null>; links?: SceneLink[]; watch: Html[] }
export interface BlueprintFile { title: string; summary: Html; assumes: Html; part: string; scene: Scene; stages: Stage[]; thinking: Html[]; lessons?: string[] }
export interface CheatFile { title: string; sections: { title: string; table?: { head: string[]; cells: Html[][] }; items?: Html[]; numbers?: { n: string; what: string }[] }[] }
export interface Model { id: string; name: string; oneLine: Html; group: string; idea: Html; whenToUse: Html[]; howTo: Html[]; example: Html; pitfalls: Html[] }

/* ---- Index ---- */
export interface Part { id: string; title: string; summary: Html; /** What the lessons cover, as a plain list for the front page. */ topics: string; lessons: string[] }
export interface Index {
  course: { parts: Part[] }
  lessons: Record<string, { title: string; summary: Html; level: Level; minutes: number; check: number }>
  stories: Record<string, Entry>; incidents: Record<string, Entry>; replays: Record<string, Entry>; blueprints: Record<string, Entry>
  companies: Record<string, { title: string; summary: Html; order: number }>; capstones: Record<string, { title: string; summary: Html; order: number; time: string }>
  cheatsheets: string[]
}
export interface Entry { title: string; summary: Html; part: string; minutes: number; level: Level; steps: number; order?: number; date?: string; org?: string }
