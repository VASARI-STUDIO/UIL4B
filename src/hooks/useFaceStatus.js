import { useCallback, useEffect, useState } from 'react'
import { loadFont, reloadFont, verifyFontLoaded } from '../utils/googleFonts'

// How long a face may take before its specimen says it did not load. Long on
// purpose: a slow connection is still loading, and a face that lands later
// replaces the failed state on its own.
export const FACE_WAIT_MS = 20000
const LATE_MS = 120000

// Whether one specimen's family is really painting: 'loading', 'ready' or
// 'failed', and a retry that fetches the family again. `weights` lists the body
// weight first, then the other cuts the specimen paints. `active` holds the
// request back until the specimen is near the viewport.
export default function useFaceStatus(family, weights, active = true) {
  const [attempt, setAttempt] = useState(0)
  const weightKey = weights.join(',')
  const key = `${family}|${weightKey}|${attempt}`
  const [result, setResult] = useState({ key: '', status: 'loading' })

  useEffect(() => {
    if (!active || !family) return undefined
    let cancelled = false
    const settle = (status) => { if (!cancelled) setResult({ key, status }) }
    const list = weightKey.split(',').map(Number)
    const timer = setTimeout(() => settle('failed'), FACE_WAIT_MS)
    Promise.resolve(loadFont(family, list))
      .then(async (sheet) => {
        if (sheet === 'error') return 'failed'
        const body = await verifyFontLoaded(family, list[0], { timeout: LATE_MS })
        // The other cuts are separate files. Wait for them so the first fit is
        // measured in the real face; one failing does not hold the specimen back.
        if (body === 'ok') {
          for (const w of list.slice(1)) await verifyFontLoaded(family, w, { timeout: LATE_MS })
        }
        return body
      })
      .catch(() => 'failed')
      .then((status) => {
        clearTimeout(timer)
        settle(status === 'ok' ? 'ready' : 'failed')
      })
    return () => { cancelled = true; clearTimeout(timer) }
  }, [family, weightKey, key, active])

  const retry = useCallback(() => {
    // Back to loading at once; the fetch is under way before the effect re-reads it.
    Promise.resolve(reloadFont(family))
    setAttempt((n) => n + 1)
  }, [family])

  return [result.key === key ? result.status : 'loading', retry]
}
