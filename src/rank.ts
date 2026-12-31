/** Levels and badges. Both are worked out from progress, never stored, and never taken away. */
import type { State } from './store.ts'
import type { Kind } from './look.ts'

/** A lesson counts one. A live incident recovered counts two, once each. Other practice and each game counts one, once. */
export function points(s: State) {
  return Object.keys(s.done).length + 2 * recovered(s) + Object.keys(s.games).length
}
export const levels: [number, string][] = [[0, 'Shadow'], [5, 'On call'], [20, 'First responder'], [50, 'Incident lead'], [110, 'Staff operator'], [200, 'Principal'], [320, 'The one they phone']]
export function level(s: State) {
  const n = points(s), i = levels.findLastIndex(([at]) => n >= at), next = levels[i + 1]
  return { n, i, name: levels[i][1], next, share: next ? (n - levels[i][0]) / (next[0] - levels[i][0]) : 1 }
}
/** How many different live incidents were recovered. */
const recovered = (s: State) => new Set(s.runs.filter(r => r.won).map(r => r.sim)).size
const starts = (s: State, p: string) => Object.keys(s.done).filter(k => k.startsWith(p)).length
export const badges: { id: string; k: Kind; name: string; how: string; got: (s: State) => boolean }[] = [
  { id: 'first', k: 'flag', name: 'First day', how: 'Finish a lesson', got: s => starts(s, 'learn/') > 0 },
  { id: 'lunch', k: 'people', name: 'Lunch served', how: 'Survive a rush hour with few orders lost', got: s => (s.games['rush-hour']?.best ?? 0) >= 80 },
  { id: 'pager', k: 'phone', name: 'Took the page', how: 'Recover a live incident', got: s => s.runs.some(r => r.won) },
  { id: 'calm', k: 'gate', name: 'Steady hands', how: 'Recover using under 15% of the budget', got: s => s.runs.some(r => r.won && r.burn < 15) },
  { id: 'all', k: 'monitor', name: 'Seen it all', how: 'Recover ten different live incidents', got: s => recovered(s) >= 10 },
  { id: 'every', k: 'control', name: 'Nothing left to break', how: 'Recover twenty different live incidents', got: s => recovered(s) >= 20 },
  { id: 'eye', k: 'key', name: 'Sharp eye', how: 'Find every bad line in a round', got: s => (s.games['bad-line']?.best ?? 0) >= 6 },
  { id: 'four', k: 'registry', name: 'Four by four', how: 'Solve a puzzle without a mistake', got: s => (s.games['four-by-four']?.best ?? 0) >= 4 },
  { id: 'quiet', k: 'dns', name: 'Let them sleep', how: 'Sort ten alerts without a slip', got: s => (s.games['page-or-sleep']?.best ?? 0) >= 10 },
  { id: 'noise', k: 'pipeline', name: 'Signal, not noise', how: 'Judge eight releases early and well', got: s => (s.games['ship-or-stop']?.best ?? 0) >= 64 },
  { id: 'sleuth', k: 'dns', name: 'Good nose', how: 'Solve three cold cases with few clues', got: s => (s.games['cold-case']?.best ?? 0) >= 26 },
  { id: 'packed', k: 'node', name: 'No wasted space', how: 'Fit every pod in', got: s => (s.games['fit-them-in']?.best ?? 0) >= 5 },
  { id: 'quarter', k: 'flag', name: 'A good quarter', how: 'Finish twelve weeks with 75 or more', got: s => (s.games['twelve-weeks']?.best ?? 0) >= 75 },
  { id: 'arcade', k: 'lb', name: 'Player', how: 'Try ten different games', got: s => Object.keys(s.games).length >= 10 },
  { id: 'history', k: 'repo', name: 'Historian', how: 'Work through five real outages', got: s => starts(s, 'replays/') >= 5 },
  { id: 'labs', k: 'gpu', name: 'Lab coat', how: 'Try five labs', got: s => starts(s, 'labs/') >= 5 },
  { id: 'week', k: 'db', name: 'Regular', how: 'Learn on ten different days', got: s => s.days.length >= 10 },
  { id: 'fifty', k: 'server', name: 'Fifty down', how: 'Finish fifty lessons', got: s => starts(s, 'learn/') >= 50 },
]
