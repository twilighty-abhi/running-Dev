import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { get, saveGame } from '../store.ts'
import { CopyButton } from '../ui.tsx'
import { games, type Game } from './catalog.ts'

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!get().calm
/** The end of a game: score, best, and what to do next. Saves the score once, when it appears. */
export function Over({ game, score, say, again, marks, children }: { game: Game; score: number; say: string; again: () => void; marks?: string; children?: ReactNode }) {
  const [before] = useState(() => get().games[game.id]?.best), [best, setBest] = useState(false), el = useRef<HTMLDivElement>(null), saved = useRef(false)
  useEffect(() => { if (saved.current) return; saved.current = true; setBest(saveGame(game.id, score, game.title)); el.current?.focus({ preventScroll: true }); el.current?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }) }, [game, score])
  const next = games[(games.findIndex(g => g.id === game.id) + 1) % games.length], url = `${location.origin}${import.meta.env.BASE_URL}games/${game.id}`
  const text = `Running Dev: ${game.title}\n${score} ${game.unit}${marks ? `\n${marks}` : ''}\n${url}`
  return <div className="over sun" tabIndex={-1} ref={el} role="status">
    <div><span className="big">{score}</span><p className="unit">{game.unit}</p></div>
    <div className="stack g20"><div className="stack g8"><h2>{best ? 'Your best yet' : say}</h2><p>{best ? say + '. ' : ''}{before === undefined ? 'First play saved. Now beat it.' : best ? `You were at ${before}.` : `Your best is ${Math.max(before, score)}.`}</p></div>
      <div className="row"><button className="go" onClick={again}>Play again</button><CopyButton text={text}>Copy result</CopyButton><Link className="btn" to={`/games/${next.id}`}>Next: {next.title}</Link></div>{children}</div>
  </div>
}
export const Lives = ({ n, of }: { n: number; of: number }) => <span className="lives" role="img" aria-label={`${n} of ${of} lives left`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
export const Steps = ({ marks, of }: { marks: (boolean | undefined)[]; of: number }) => <span className="marks" role="img" aria-label={`${marks.filter(m => m !== undefined).length} of ${of} played, ${marks.filter(Boolean).length} right`}>{Array.from({ length: of }, (_, i) => <i key={i} className={marks[i] === undefined ? '' : marks[i] ? 'yes' : 'no'} />)}</span>
export const blocks = (m: (boolean | undefined)[]) => m.map(x => (x ? '🟩' : '🟥')).join('')
export function shuffle<T>(a: T[], r: () => number) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
export const fresh = () => Math.floor(Math.random() * 1e9)
export const good = (n: number, of: number) => (n === of ? 'A perfect round' : n >= of * 0.7 ? 'Good eye' : n >= of * 0.4 ? 'Getting there' : 'That one was rough')
/** What was right, and why. Moves on when the reader is ready. */
export const Why = ({ ok, text, next, last }: { ok: boolean; text: string; next: () => void; last: boolean }) => <div className={`why ${ok ? 'ok' : 'miss'}`} role="status"><div className="stack g8"><h2>{ok ? 'Yes' : 'Not that one'}</h2><p>{text}</p></div><button autoFocus className="go" onClick={next}>{last ? 'See the score' : 'Next'}</button></div>
