import type { Kind } from '../look.ts'
export interface Game { id: string; title: string; summary: string; k: Kind; how: string; unit: string; mins: number; part: string }
export const games: Game[] = [
  { id: 'rush-hour', title: 'Rush hour', k: 'people', part: 'judgement', mins: 1, unit: '% of a perfect lunch', summary: 'Sixty seconds of lunch. Add servers too late and orders fail. Add too many and the money is gone.', how: 'New servers take four seconds to start, so stay ahead of the crowd.' },
  { id: 'bad-line', title: 'Bad line', k: 'key', part: 'security', mins: 3, unit: 'of 6 found', summary: 'One line in this file will take production down. Click it.', how: 'Six files. You get one click for each.' },
  { id: 'four-by-four', title: 'Four by four', k: 'registry', part: '', mins: 4, unit: 'lives left', summary: 'Sixteen words, four hidden groups, four lives. A new puzzle every day.', how: 'Pick four words that belong together. A wrong guess costs a life.' },
  { id: 'page-or-sleep', title: 'Page or sleep', k: 'phone', part: 'observability', mins: 2, unit: 'of 10 sorted well', summary: 'It is 3 a.m. and ten alerts arrive. Decide which ones deserve a human.', how: 'Wake someone, leave it for the morning, or delete the alert. Keys 1, 2 and 3 work too.' },
  { id: 'weak-link', title: 'Weak link', k: 'lb', part: 'designing-for-failure', mins: 2, unit: 'of 5 found', summary: 'Everything is doubled, almost. Find the one box that takes it all down.', how: 'Click the box whose loss stops every order.' },
  { id: 'in-what-order', title: 'In what order?', k: 'pipeline', part: '', mins: 3, unit: 'of 3 without a slip', summary: 'The right steps, shuffled. Put them back the way they really happen.', how: 'Tap the steps in order, first to last. Three rounds.' },
  { id: 'longer-or-shorter', title: 'Longer or shorter?', k: 'dns', part: 'networks', mins: 2, unit: 'in a row', summary: 'A disk seek or a trip across the ocean? One mistake ends the run.', how: 'Pick the one that takes longer. It gets closer as you go.' },
]
export const gameById = (id: string) => games.find(g => g.id === id)
const dayNo = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
/** Everyone gets the same puzzle and the same second game on a given day. */
export const daily = (n: number, d?: Date) => dayNo(d) % n
export const gameToday = (d?: Date) => { const rest = games.filter(g => g.id !== 'four-by-four'); return rest[dayNo(d) % rest.length] }
