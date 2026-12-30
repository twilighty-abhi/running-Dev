/** One primary, one or two copies, and a bad moment. What is lost, for how long, and what every write costs you. */
export interface Setup { mode: 'async' | 'sync' | 'quorum'; far: 'zone' | 'region'; wait: 10 | 30 | 120; fence: boolean }
export type Event = 'dies' | 'blip' | 'split' | 'copy'
const RTT = { zone: 1.5, region: 70 }
export const WRITES = 200 // orders a second
export function judge(s: Setup, e: Event) {
  const rtt = RTT[s.far], lag = s.mode === 'async' ? (s.far === 'zone' ? 0.05 : 0.4) : 0
  const commit = 1 + (s.mode === 'async' ? 0 : rtt)
  const promote = 15 // seconds to promote and reconnect
  let lost = 0, down = 0, conflict = 0
  const notes: string[] = []
  if (e === 'dies') {
    down = s.wait + promote; lost = Math.round(WRITES * lag)
    notes.push(lost ? `The copy was ${lag * 1000} ms behind, so about ${lost} orders that customers saw as confirmed are gone.` : 'Every confirmed order was already on another machine.')
  } else if (e === 'blip') {
    // The primary is unreachable for 20 seconds, then fine.
    if (s.wait < 20) { down = s.wait + promote; lost = Math.round(WRITES * lag); notes.push('It would have come back in 20 seconds. You failed over anyway, and now the old primary has to be rebuilt.') } else { down = 20; notes.push('You waited, and it came back. No failover was needed.') }
  } else if (e === 'split') {
    // The primary is alive and still takes orders from some app servers, but the copies cannot see it for ten minutes.
    if (s.fence) { down = s.wait + promote; lost = Math.round(WRITES * lag); notes.push('The old primary was cut off before the new one started, so only one of them ever took orders.') }
    else if (s.mode !== 'async') { down = s.wait + promote; notes.push('The old primary could not get an answer from a copy, so it could not confirm new orders. Synchronous writes acted as the fence.') }
    else { conflict = WRITES * 0.4 * (600 - s.wait); lost = Math.round(WRITES * lag); down = s.wait + promote; notes.push('Two databases both took orders for minutes. Nobody can merge them automatically.') }
  } else {
    if (s.mode === 'sync') { down = 600; notes.push('The only copy is gone, and the primary refuses to confirm anything without it. A spare made you less available.') }
    else notes.push(s.mode === 'quorum' ? 'The other copy answers, so writes carry on.' : 'The primary carries on. Until the copy is back, you have no safety net.')
  }
  return { commit, lost, down, conflict: Math.round(conflict), notes }
}
