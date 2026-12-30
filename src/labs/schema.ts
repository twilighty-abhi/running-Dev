/** Renaming a column while the app runs. Old and new code are both live during every deploy. */
export type Step = 'add' | 'both' | 'fill' | 'read' | 'stop' | 'drop'
export const STEPS: Record<Step, { name: string; kind: 'database' | 'deploy' }> = {
  drop: { name: 'Drop the old column', kind: 'database' }, read: { name: 'Deploy: read the new column', kind: 'deploy' }, add: { name: 'Add the new column, empty', kind: 'database' },
  stop: { name: 'Deploy: stop writing the old column', kind: 'deploy' }, fill: { name: 'Copy old values over, in small batches', kind: 'database' }, both: { name: 'Deploy: write to both columns', kind: 'deploy' },
}
export const RIGHT: Step[] = ['add', 'both', 'fill', 'read', 'stop', 'drop']
/** Plays the chosen order and reports the first thing that breaks, or nothing. */
export function play(order: Step[]) {
  const done = new Set<Step>(), out: { step: Step; bad?: string; undo: boolean }[] = []
  for (const s of order) {
    const has = (x: Step) => done.has(x)
    let bad: string | undefined
    if (s === 'both' && !has('add')) bad = 'The code writes to a column that does not exist. Every save fails.'
    if (s === 'fill' && !has('add')) bad = 'There is nowhere to copy the values to.'
    if (s === 'fill' && has('add') && !has('both')) bad = 'The copy finishes, and customers keep saving to the old column only. Everything saved after the copy is missing from the new one.'
    if (s === 'read' && !has('add')) bad = 'The code reads a column that does not exist. Every page fails.'
    if (s === 'read' && has('add') && !(has('fill') && has('both'))) bad = has('fill') ? 'Recent changes were never written to the new column. Customers see old phone numbers.' : 'The new column is mostly empty. Customers see blank profiles.'
    if (s === 'stop' && !has('both')) bad = 'New values are not written anywhere the app will look.'
    if (s === 'stop' && has('both') && !has('read')) bad = 'The app still reads the old column, and nothing updates it any more.'
    if (s === 'drop' && !has('stop')) bad = has('read') ? 'Running code still writes to the old column. Saves fail the moment it is gone.' : 'The old column was the only good copy, and it is gone.'
    out.push({ step: s, bad, undo: s !== 'drop' })
    if (bad) break
    done.add(s)
  }
  return out
}
