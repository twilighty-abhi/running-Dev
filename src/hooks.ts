import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { get } from './store.ts'

const mq = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)')
/** True when the reader asked for less motion, in the system or on the Record page. */
export const useCalm = () => useSyncExternalStore(f => { mq?.addEventListener('change', f); return () => mq?.removeEventListener('change', f) }, () => !!mq?.matches || !!get().calm)

export function useTitle(t?: string) {
  useEffect(() => { document.title = t ? `${t} · Running Dev` : 'Running Dev: advanced DevOps, learned by running it' }, [t])
}
/** Loads a content module on demand. undefined while loading, null when it does not exist. */
export function useLoad<T>(load: (() => Promise<unknown>) | undefined, key: string): T | null | undefined {
  const [s, set] = useState<{ key: string; v: T | null }>()
  useEffect(() => {
    let live = true
    if (!load) { set({ key, v: null }); return }
    load().then(m => { if (live) set({ key, v: (m as { default: T }).default }) }, () => { if (live) set({ key, v: null }) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return s?.key === key ? s.v : undefined
}
export function useWidth<T extends Element>() {
  const ref = useRef<T>(null), [w, set] = useState(600)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => set(el.clientWidth || 600))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}
/** Calls f for a key press, unless the reader is typing. */
export function useKeys(f: (k: string, e: KeyboardEvent) => void) {
  const r = useRef(f)
  r.current = f
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest('input,textarea,select,[contenteditable]')) return
      r.current(e.key, e)
    }
    addEventListener('keydown', h)
    return () => removeEventListener('keydown', h)
  }, [])
}
