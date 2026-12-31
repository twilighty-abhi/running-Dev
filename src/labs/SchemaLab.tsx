import { useState } from 'react'
import { finish } from '../store.ts'
import { play, RIGHT, STEPS, type Step } from './schema.ts'

export default function SchemaLab() {
  const [order, setOrder] = useState<Step[]>([]), run = play(order), broke = run.at(-1)?.bad, won = order.length === 6 && !broke
  const add = (s: Step) => { const o = [...order, s]; setOrder(o); if (o.length === 6 && !play(o).at(-1)!.bad) finish('labs/schema-change', 'lab: renamed a column without downtime') }
  return <div className="lab">
    <div className="stack g20"><p className="h3" id="st">Choose the next step</p>
      <div className="opts" role="group" aria-labelledby="st">{(Object.keys(STEPS) as Step[]).map(s => <button key={s} disabled={order.includes(s) || !!broke || won} className={order.includes(s) ? 'dim' : ''} onClick={() => add(s)}>{STEPS[s].name}</button>)}</div>
      <div className="row"><button disabled={!order.length} onClick={() => setOrder(order.slice(0, -1))}>Take back</button><button disabled={!order.length} onClick={() => setOrder([])}>Start over</button></div></div>
    <div className="stack g28">
      <div role="status"><h2 className={broke ? 'bad' : won ? 'good' : ''}>{broke ? 'Customers notice' : won ? 'Nobody noticed a thing' : order.length ? 'Still running' : 'The app is live and people are saving'}</h2></div>
      {order.length > 0 && <ol className="list">{run.map((r, i) => <li key={r.step} style={{ padding: '14px 0' }}><b>{i + 1}. {STEPS[r.step].name}</b><br /><span className={r.bad ? 'bad' : 'quiet'}>{r.bad ?? (r.undo ? 'Works. You can still go back from here.' : 'Works. There is no going back from this one, which is why it comes last.')}</span></li>)}</ol>}
      {won && <p>Six small steps instead of one. Each of the first five can be undone, and old and new code can run side by side after every one of them. In a real system, leave days between the last two.</p>}
      {broke && <p>Take the step back and ask: which code is running right now, and what does it read and write?</p>}
      {!order.length && <p className="quiet">There are {RIGHT.length} steps. At every moment some servers run the old code and some the new, so each step has to work with both.</p>}
    </div>
  </div>
}
