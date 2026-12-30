import { useState } from 'react'
import { Seg } from '../ui.tsx'
export default function CanaryTime() {
  const [u, setU] = useState(1000000), [share, setShare] = useState(1)
  const m = 10 / (u * 0.0058 * 60 * (share / 100) * 0.005)
  const out = m < 1 ? `${Math.max(1, Math.round(m * 60))} seconds` : m < 90 ? `${Math.round(m)} minutes` : m < 2880 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`
  return <>
    <h3>How long until a bad release shows itself?</h3>
    <div className="two" style={{ gap: '20px 48px' }}>
      <div><span className="quiet">People using the app each day</span><Seg label="People using the app each day" value={u} options={[[100, '100'], [10000, '10,000'], [1000000, '1,000,000']]} onPick={setU} /></div>
      <div><label htmlFor="cshare">Canary gets <span className="num">{share}%</span> of traffic</label><input id="cshare" type="range" min="1" max="50" value={share} onChange={e => setShare(+e.target.value)} /></div>
    </div>
    <div role="status"><span className="big">{out}</span><p className="quiet" style={{ marginTop: 10 }}>{m > 1440 ? 'Nobody waits this long. The canary is decoration.' : m > 30 ? 'Longer than most teams watch. They promote it before it can fail.' : m > 5 ? 'Workable, if something other than a person is watching.' : 'Fast enough to trust.'}</p></div>
    <p className="small quiet">Assumes the bug fails 1 request in 200, and you want to see 10 extra failures before calling it real. Peak traffic is taken as 58 requests a second per 10,000 daily users.</p>
  </>
}
