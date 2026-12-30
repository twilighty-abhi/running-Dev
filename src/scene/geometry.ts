/** Scene geometry, shared by the renderer and the content checker. Grid: 60px per column, 30px per row. */
import type { Scene, SceneLink, SceneNode } from '../types.ts'

export const px = ([c, r]: [number, number]) => ({ x: c * 60, y: r * 30 })

/** Roads run along the two isometric directions with one bend. Prefer the bend that stays between the ends. */
export function road(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y
  const k = (dx / 2 + dy) / 2, m = (dx / 2 - dy) / 2
  if (Math.abs(dy) > Math.abs(dx) / 2 + 1) return `M${a.x} ${a.y}L${b.x} ${b.y}`
  const first = Math.abs(k) >= Math.abs(m)
  const mid = first ? { x: a.x + 2 * k, y: a.y + k } : { x: a.x + 2 * m, y: a.y - m }
  return `M${a.x} ${a.y}L${mid.x} ${mid.y}L${b.x} ${b.y}`
}

export type Patch = Record<string, Partial<SceneNode> | null>
/** Applies one step's changes. Links to nodes that no longer exist disappear. */
export function patch(scene: Scene, set?: Patch, links?: SceneLink[]): Scene {
  const nodes = { ...scene.nodes }
  for (const [id, p] of Object.entries(set ?? {})) {
    if (p === null) delete nodes[id]
    else nodes[id] = { ...nodes[id], ...p } as SceneNode
  }
  return { nodes, links: (links ?? scene.links ?? []).filter(([a, b]) => nodes[a] && nodes[b]) }
}
/** The scene at every step. */
export const frames = (base: Scene, steps: { set?: Patch; links?: SceneLink[] }[]) => {
  const out: Scene[] = []
  let cur = base
  for (const s of steps) out.push((cur = patch(cur, s.set, s.links)))
  return out
}
