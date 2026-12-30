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

export function App() {
  const at = useLocation(), go = useNavigate(), [find, setFind] = useState(false)
  useEffect(() => { if (!at.hash) scrollTo(0, 0); setFind(false) }, [at.pathname, at.hash])
  useKeys((k, e) => { if (k === '/') { e.preventDefault(); setFind(true) } else if (k === 'g') go('/'); else if (k === 'c') go('/course'); else if (k === 'p') go('/practice'); else if (k === 'r') go('/record') })
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setFind(true) } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [])
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: defs }} />
    <header><div className="in">
      <Link className="logo" to="/"><svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true"><path d="M13 14 24 19.500 13 25 2 19.500Z" fill="#6d6d6d" /><path d="M13 8.500 24 14 13 19.500 2 14Z" fill="#b8b8b8" stroke="#0d0d0d" /><path d="M13 3 24 8.500 13 14 2 8.500Z" fill="#ffc93c" stroke="#0d0d0d" /></svg>Running Dev</Link>
      <nav className="main" aria-label="Main"><NavLink to="/" end>Production</NavLink><NavLink to="/course">Course</NavLink><NavLink to="/practice">Practice</NavLink><NavLink to="/record">Record</NavLink></nav>
      <button className="find" onClick={() => setFind(true)} aria-keyshortcuts="/">Search</button>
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
      <Route path="record" element={<Record />} /><Route path="review" element={<Review />} /><Route path="about" element={<About />} />
      <Route path="*" element={<NotFound />} />
    </Routes></Suspense></Catch></main>
    <footer><div className="in"><Link to="/about">About</Link><Link to="/toolkit">Thinking toolkit</Link><Link to="/glossary">Glossary</Link><Link to="/companies">How others do it</Link><Link to="/capstones">Capstones</Link><a href="https://github.com/twilighty-abhi/running-Dev">Source</a><a href="https://github.com/twilighty-abhi/running-Dev/issues/new/choose">Report a mistake</a></div></footer>
    {find && <Palette close={() => setFind(false)} />}
  </>
}
