import { useState } from 'react'
import { fmt } from '../drills/index.ts'
import { Choice, Gauges, Legend, Slider } from '../ui.tsx'
import { fit, GPUS, MODELS, perMillion } from './fit.ts'

const CTX = [500, 1000, 2000, 4000, 8000, 16000, 32000, 128000], g1 = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} GB`
export default function FitLab() {
  const [m, setM] = useState('m'), [bits, setBits] = useState(16), [gb, setGb] = useState(48), [n, setN] = useState(1), [c, setC] = useState(3)
  const [price, setPrice] = useState(2.5), [rate, setRate] = useState(1000), [use, setUse] = useState(20)
  const r = fit(MODELS[m], bits, gb, n, CTX[c]), cost = perMillion(price * n, rate, use / 100), total = r.usable / 0.9, bar = (v: number) => `${Math.max(0, Math.min(100, (v / total) * 100))}%`
  return <div className="stack gx">
    <div className="lab">
      <div className="stack g28">
        <Choice label="Model size, in parameters" value={m} options={Object.entries(MODELS).map(([k, v]) => [k, v.name])} onPick={setM} />
        <Choice label="Bits per weight" value={bits} options={[[16, '16, as published'], [8, '8, usually hard to notice'], [4, '4, test it on your own questions']]} onPick={setBits} />
        <Choice label="Memory on each GPU" value={gb} options={GPUS.map(g => [g.gb, g.name])} onPick={setGb} />
        <Choice label="GPUs working together" value={n} options={[[1, '1'], [2, '2'], [4, '4']]} onPick={setN} />
        <Slider id="ctx" label="Tokens in each conversation" value={c} min={0} max={CTX.length - 1} show={CTX[c].toLocaleString('en')} onChange={setC} />
      </div>
      <div className="stack g28">
        <div role="status"><h2 className={r.fits ? 'good' : 'bad'}>{r.left <= 0 ? 'The model does not fit' : !r.fits ? 'The model fits, but not one conversation' : `Room for ${r.chats.toLocaleString('en')} conversation${r.chats === 1 ? '' : 's'} at once`}</h2></div>
        <Gauges items={[{ v: g1(r.weights), label: 'The model itself', tone: r.left <= 0 ? 'bad' : '' }, { v: r.chat < 1 ? `${Math.round(r.chat * 1000)} MB` : g1(r.chat), label: 'Memory of each conversation' }, { v: g1(Math.max(0, r.left)), label: 'Left for conversations' }]} />
        <div role="img" aria-label={`Model ${g1(r.weights)}, free ${g1(Math.max(0, r.left))} of ${total} GB`} style={{ height: 60, border: '1px solid var(--edge)', display: 'flex' }}><div style={{ width: bar(r.weights), background: r.left <= 0 ? 'var(--red)' : 'var(--c1)' }} /><div style={{ width: bar(Math.min(Math.max(0, r.left), r.chats * r.chat)), background: 'repeating-linear-gradient(90deg, var(--c2) 0 5px, var(--bg) 5px 7px)' }} /></div>
        <Legend items={[['var(--c1)', 'The model'], ['var(--c2)', 'Conversations'], ['var(--bg)', 'Kept free for working space']]} />
        <p>{r.left <= 0 ? 'Use fewer bits, a bigger GPU, or several together.' : CTX[c] >= 16000 ? 'Long conversations are what fills the memory here, not the model.' : bits === 16 && r.chats < 20 ? 'Try 8 bits. Halving the model frees far more room for conversations than it looks.' : 'Now make the conversations longer and watch the room disappear.'}</p>
      </div>
    </div>
    <div className="lab result">
      <div className="stack g28"><h2>What does a million tokens cost?</h2>
        <Slider id="pr" label="Price of one GPU, an hour" value={price} min={0.5} max={10} step={0.5} show={`$${price.toFixed(2)}`} onChange={setPrice} />
        <Slider id="rt" label="Tokens a second when busy, from all GPUs together" value={rate} min={100} max={10000} step={100} show={rate.toLocaleString('en')} onChange={setRate} />
        <Slider id="us" label="Share of the day it is busy" value={use} min={2} max={100} step={2} show={`${use}%`} onChange={setUse} /></div>
      <div className="stack g20"><span className="big">${cost >= 100 ? Math.round(cost) : cost.toFixed(2)}</span><p className="quiet">for a million generated tokens, on {n} GPU{n > 1 ? 's' : ''}. At full use it would be ${perMillion(price * n, rate, 1).toFixed(2)}.</p>
        <p>{use < 30 ? 'An idle GPU costs the same as a busy one. At this level of use, compare with the price of an API before you buy anything.' : use > 80 ? 'Hard to reach with people who sleep. Batch work at night is how most teams get here.' : `Compare this with an API price. You would break even with an API that charges $${fmt(cost)} for a million tokens, before paying anyone to run it.`}</p></div>
    </div>
  </div>
}
