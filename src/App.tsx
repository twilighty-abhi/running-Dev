import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useKeys } from './hooks.ts'
import { Palette } from './Palette.tsx'
import { Home } from './pages/Home.tsx'
import { defs } from './scene/glyphs.ts'
import { Loading } from './ui.tsx'

const page = (f: () => Promise<Record<string, unknown>>, name: string) => lazy(async () => ({ default: (await f())[name] as () => ReactNode }))
const Course = page(() => import('./pages/Course.tsx'), 'Course'), PartPage = page(() => import('./pages/Course.tsx'), 'PartPage')
const Lesson = page(() => import('./pages/Lesson.tsx'), 'Lesson'), Company = page(() => import('./pages/Lesson.tsx'), 'Company'), Companies = page(() => import('./pages/Lesson.tsx'), 'Companies'), Capstones = page(() => import('./pages/Lesson.tsx'), 'Capstones'), Capstone = page(() => import('./pages/Lesson.tsx'), 'Capstone')
const Story = page(() => import('./pages/Story.tsx'), 'Story')
const Games = page(() => import('./pages/Games.tsx'), 'Games'), GamePage = page(() => import('./pages/Games.tsx'), 'GamePage')
const Practice = page(() => import('./pages/Practice.tsx'), 'Practice'), Live = page(() => import('./pages/Practice.tsx'), 'Live')
const Decision = page(() => import('./pages/Decision.tsx'), 'Decision'), Replay = page(() => import('./pages/Replay.tsx'), 'Replay')
const Drill = page(() => import('./pages/Drill.tsx'), 'DrillPage'), Lab = page(() => import('./pages/Lab.tsx'), 'Lab')
const Blueprint = page(() => import('./pages/Blueprint.tsx'), 'Blueprint'), Cheatsheet = page(() => import('./pages/Reference.tsx'), 'Cheatsheet')
const Toolkit = page(() => import('./pages/Reference.tsx'), 'Toolkit'), Glossary = page(() => import('./pages/Reference.tsx'), 'Glossary')
const Record = page(() => import('./pages/Record.tsx'), 'Record'), Review = page(() => import('./pages/Record.tsx'), 'Review'), About = page(() => import('./pages/About.tsx'), 'About')

class Catch extends Component<{ children: ReactNode; at: string }, { bad?: boolean }> {
  state: { bad?: boolean } = {}
  static getDerivedStateFromError() { return { bad: true } }
  componentDidUpdate(p: { at: string }) { if (p.at !== this.props.at && this.state.bad) this.setState({ bad: false }) }
  render() {
    return this.state.bad ? <div className="in band stack g20"><h1>This page did not load</h1><p className="quiet">The site may have been updated while you had it open. Reloading usually fixes it.</p><div><button className="go" onClick={() => location.reload()}>Reload</button></div></div> : this.props.children
  }
}

export function NotFound() {
  return <div className="in band stack g20"><h1>There is nothing here</h1><p className="quiet">The page may have moved. Search for it, or go back to the course.</p><div><Link className="btn go" to="/course">Open the course</Link></div></div>
}

/** A tiffin carrier: three tins and a handle. Also a stack of servers. */
const Logo = () => <svg width="30" height="34" viewBox="0 0 30 34" aria-hidden="true"><path d="M7 11C7 0 23 0 23 11" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="2" y="9" width="26" height="7" rx="2.500" fill="#ff6a45" /><rect x="3" y="17.500" width="24" height="7" rx="2" fill="#8fa3ff" /><rect x="3" y="26" width="24" height="7" rx="2" fill="currentColor" /></svg>

export function App() {
  const at = useLocation(), go = useNavigate(), [find, setFind] = useState(false)
  useEffect(() => { if (!at.hash) scrollTo(0, 0); setFind(false) }, [at.pathname, at.hash])
  useKeys((k, e) => { if (k === '/') { e.preventDefault(); setFind(true) } else if (k === 'h') go('/'); else if (k === 'g') go('/games'); else if (k === 'c') go('/course'); else if (k === 'p') go('/practice'); else if (k === 'r') go('/record') })
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setFind(true) } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [])
  const night = /^\/incident(\/|$)/.test(at.pathname), sunny = /^\/($|(course|practice|games|record|companies|capstones|toolkit|glossary)\/?$|course\/)/.test(at.pathname)
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: defs }} />
    <header className={night ? 'night' : sunny ? 'sun' : ''}><div className="in">
      <Link className="logo" to="/"><Logo />Running Dev</Link>
      <nav className="main" aria-label="Main"><NavLink to="/course">Course</NavLink><NavLink to="/games">Games</NavLink><NavLink to="/practice">Practice</NavLink><NavLink to="/record">Record</NavLink></nav>
      <button className="find" onClick={() => setFind(true)} aria-keyshortcuts="/">Search <kbd>/</kbd></button>
    </div></header>
    <main id="main" tabIndex={-1} style={{ outline: 'none' }}><Catch at={at.pathname}><Suspense fallback={<Loading />}><Routes>
      <Route index element={<Home />} />
      <Route path="course" element={<Course />} /><Route path="course/:part" element={<PartPage />} />
      <Route path="learn/:part/:slug" element={<Lesson />} /><Route path="stories/:id" element={<Story />} />
      <Route path="practice" element={<Practice />} /><Route path="incident" element={<Live />} /><Route path="incident/:id" element={<Live />} />
      <Route path="incidents/:id" element={<Decision />} /><Route path="replays/:id" element={<Replay />} />
      <Route path="drills/:id" element={<Drill />} /><Route path="labs/:id" element={<Lab />} />
      <Route path="blueprints/:id" element={<Blueprint />} /><Route path="cheatsheets/:id" element={<Cheatsheet />} />
      <Route path="toolkit" element={<Toolkit />} /><Route path="glossary" element={<Glossary />} />
      <Route path="companies" element={<Companies />} /><Route path="companies/:id" element={<Company />} />
      <Route path="capstones" element={<Capstones />} /><Route path="capstones/:id" element={<Capstone />} />
      <Route path="games" element={<Games />} /><Route path="games/:id" element={<GamePage />} />
      <Route path="record" element={<Record />} /><Route path="review" element={<Review />} /><Route path="about" element={<About />} />
      <Route path="*" element={<NotFound />} />
    </Routes></Suspense></Catch></main>
    <footer className="night"><div className="in">
      <div className="stack"><Link className="logo" to="/"><Logo />Running Dev</Link><p className="quiet">A free, open-source course on advanced DevOps, for engineers who already ship software. No account, no tracking.</p></div>
      {([['Learn', [['/course', 'Course'], ['/practice', 'Practice'], ['/games', 'Games'], ['/capstones', 'Capstones']]], ['Look things up', [['/toolkit', 'Thinking toolkit'], ['/glossary', 'Glossary'], ['/companies', 'How others do it'], ['/about', 'About']]], ['Take part', [['https://github.com/twilighty-abhi/running-Dev', 'Source'], ['https://github.com/twilighty-abhi/running-Dev/issues/new/choose', 'Report a mistake'], ['https://github.com/twilighty-abhi/running-Dev/discussions', 'Discuss']]]] as [string, [string, string][]][]).map(([t, ls]) => <div key={t}><h2>{t}</h2><ul>{ls.map(([u, x]) => <li key={u}>{u.startsWith('/') ? <Link to={u}>{x}</Link> : <a href={u}>{x}</a>}</li>)}</ul></div>)}
    </div></footer>
    {find && <Palette close={() => setFind(false)} />}
  </>
}
