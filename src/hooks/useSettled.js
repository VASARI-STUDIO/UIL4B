import { useEffect, useState } from 'react'

/** How long typing must pause before the export preview is asked to redraw. */
export const SETTLE_MS = 500

/**
 * `value`, but only after it has stopped changing for `ms`. The first value is returned at once, and a change back to
 * what was already settled schedules nothing. `value` should be memoised by the caller (it is compared by identity).
 */
export default function useSettled(value, ms = SETTLE_MS) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    if (Object.is(value, settled)) return undefined
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, settled, ms])
  return settled
}
