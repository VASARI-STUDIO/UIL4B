import { useCallback, useState } from 'react'

const LIMIT = 100
const MERGE_MS = 1000

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// One value with undo and redo. `set(next, { key, held })` adds a step, except that
// changes sharing a `key` become one step while the control is held or for a second
// after the last one, so a slider drag or a typed code is undone in one press.
// `next` may be a function of the value now. `previous` and `next` are the values undo
// and redo would bring back (undefined when there is none), for a page whose steps also
// change something outside this value.
export default function useUndoStack(initial) {
  const [s, setS] = useState(() => ({ past: [], now: typeof initial === 'function' ? initial() : initial, future: [], key: null, at: 0 }))
  const set = useCallback((next, { key = null, held = false } = {}) => {
    const at = Date.now()
    setS((o) => {
      const now = typeof next === 'function' ? next(o.now) : next
      if (same(now, o.now)) return o
      const merge = key && key === o.key && (held || at - o.at < MERGE_MS)
      let past = merge ? o.past : [...o.past, o.now].slice(-LIMIT)
      // Back where the step began: there is nothing left to undo.
      if (merge && past.length && same(past[past.length - 1], now)) past = past.slice(0, -1)
      return { past, now, future: [], key: past === o.past || !merge ? key : null, at }
    })
  }, [])
  const undo = useCallback(() => setS((o) => (o.past.length
    ? { past: o.past.slice(0, -1), now: o.past[o.past.length - 1], future: [o.now, ...o.future], key: null, at: 0 } : o)), [])
  const redo = useCallback(() => setS((o) => (o.future.length
    ? { past: [...o.past, o.now], now: o.future[0], future: o.future.slice(1), key: null, at: 0 } : o)), [])
  return { value: s.now, previous: s.past[s.past.length - 1], next: s.future[0], set, undo, redo, canUndo: s.past.length > 0, canRedo: s.future.length > 0 }
}
