import { Suspense } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTitle } from '../hooks.ts'
import { labs, views } from '../labs/catalog.ts'
import { Head, Loading } from '../ui.tsx'
import { NotFound } from '../App.tsx'

export function Lab() {
  const { id = '' } = useParams(), l = labs.find(x => x.id === id), V = views[id]
  useTitle(l?.title)
  if (!l || !V) return <NotFound />
  return <div className="in band stack gl"><Head title={l.title} back={<Link to="/practice">Practice</Link>}><p>{l.intro}</p></Head><Suspense fallback={<Loading />}><V /></Suspense><p className="small quiet">A model. {l.assumes}</p></div>
}
