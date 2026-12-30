import { memo, useMemo } from 'react'
import type { NodeState, Scene, SceneNode } from '../types.ts'
import { useCalm } from '../hooks.ts'
import { px, road } from './geometry.ts'
import { glyph, tall } from './glyphs.ts'

const WORD: Partial<Record<NodeState, string>> = { hot: 'overloaded', down: 'down', slow: 'slow', off: 'standby' }
const outline = (html: string) => html.replace(/<(path|circle|ellipse) class="d"[^>]*>/g, '').replace(/fill="[^"]+"/g, 'fill="#0d0d0d"')

export interface SceneProps {
  scene: Scene
  /** All frames of a sequence, so the view does not jump between steps. */
  fit?: Scene[]
  selected?: string
  onSelect?: (id: string) => void
  label: string
  /** Drawn unlit, e.g. parts not learned yet. */
  dim?: (id: string, n: SceneNode) => boolean
}

export const SceneView = memo(function SceneView({ scene, fit, selected, onSelect, label, dim }: SceneProps) {
  const calm = useCalm()
  const box = useMemo(() => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (const s of fit ?? [scene]) for (const n of Object.values(s.nodes)) {
      const p = px(n.at), w = n.k === 'area' ? (n.size?.[0] ?? 4) * 30 + 10 : 62, h = n.k === 'area' ? (n.size?.[1] ?? 4) * 15 + 10 : 0
      x0 = Math.min(x0, p.x - w); x1 = Math.max(x1, p.x + w); y0 = Math.min(y0, p.y - (h || tall(n.k))); y1 = Math.max(y1, p.y + (h || 72))
    }
    const w = Math.max(x1 - x0, 420), h = Math.max(y1 - y0, 200)
    return `${(x0 + x1) / 2 - w / 2} ${(y0 + y1) / 2 - h / 2} ${w} ${h}`
  }, [scene, fit])
  const nodes = Object.entries(scene.nodes)
  const isGhost = (n: SceneNode) => n.s === 'ghost'
  const areas = nodes.filter(([, n]) => n.k === 'area')
  const things = nodes.filter(([, n]) => n.k !== 'area').sort((a, b) => a[1].at[1] - b[1].at[1])
  return (
    <svg className="scene" viewBox={box} role={onSelect ? 'group' : 'img'} aria-label={label}>
      {areas.map(([id, n]) => {
        const { x, y } = px(n.at), [w, h] = n.size ?? [4, 4]
        return <g key={id} className={`area ${n.s ?? ''}`}>
          <rect x={x - w * 30} y={y - h * 15} width={w * 60} height={h * 30} />
          <text x={x - w * 30 + 14} y={y - h * 15 + 24} style={{ textAnchor: 'start' }}>{n.n}{n.s && WORD[n.s] ? ` (${WORD[n.s]})` : ''}</text>
        </g>
      })}
      {(scene.links ?? []).map(([a, b, kind = 'flow'], i) => {
        const A = scene.nodes[a], B = scene.nodes[b]
        if (!A || !B) return null
        const planned = kind === 'dash' || isGhost(A) || isGhost(B)
        const back = kind === 'back', d = back ? road(px(B.at), px(A.at)) : road(px(A.at), px(B.at))
        const moving = !planned && !calm && (kind === 'flow' || kind === 'bad' || back)
        return <g key={`${a}-${b}-${i}`} className={`link ${planned ? 'dash' : kind}`}>
          <path d={d} />
          {moving && <circle r="3.5"><animateMotion dur={`${2.4 + (i % 3) * 0.5}s`} begin={`${-i * 0.7}s`} repeatCount="indefinite" path={d} /></circle>}
          {kind === 'cut' && (() => { const p = px(A.at), q = px(B.at), x = (p.x + q.x) / 2, y = (p.y + q.y) / 2; return <path className="x" d={`M${x - 8} ${y - 8}l16 16m0 -16l-16 16`} /> })()}
        </g>
      })}
      {things.map(([id, n]) => {
        const { x, y } = px(n.at), g = isGhost(n), down = n.s === 'down'
        if (n.k === 'text') return <g key={id} className="thing" style={{ transform: `translate(${x}px,${y}px)` }}><text>{n.n}</text></g>
        const art = glyph[n.k as keyof typeof glyph]
        const word = n.tag ?? (n.s ? WORD[n.s] : undefined)
        return <g key={id} className={`thing ${n.s ?? ''} ${g ? 'ghost' : ''} ${dim?.(id, n) ? 'dim' : ''} ${selected === id ? 'sel' : ''} ${onSelect ? 'can' : ''}`} style={{ transform: `translate(${x}px,${y}px)` }}
          {...(onSelect ? { tabIndex: 0, role: 'button', 'aria-pressed': selected === id, 'aria-label': `${n.n ?? id}${word ? `, ${word}` : ''}${g ? ', not here yet' : ''}${dim?.(id, n) ? ', not learned yet' : ''}`, onClick: () => onSelect(id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id) } } } : {})}>
          <path className="floor" d="M-58 0L0 -29L58 0L0 29Z" />
          <g className="art" dangerouslySetInnerHTML={{ __html: g || down ? outline(art) : art }} />
          {down && <path className="x" d="M-14 -36l28 28m0 -28l-28 28" />}
          <text y="48">{n.n}</text>
          {(word || n.sub) && <text y="66" className={`sub ${n.s ?? ''}`}>{word ?? n.sub}</text>}
        </g>
      })}
    </svg>
  )
})
