import { useEffect, useRef } from 'react'
import { EVENTS, sendEvent } from '../utils/productEvents'

/** preview_opened: once per open for the free scenes, and once if a Pro scene is opened in it. */
export function usePreviewOpened(tool, scene = 'free') {
  const sent = useRef(new Set())
  useEffect(() => {
    if (sent.current.has(scene)) return
    sent.current.add(scene)
    sendEvent(EVENTS.previewOpened, { tool, scene })
  }, [tool, scene])
}

// Long enough that a word still being typed is not counted as a search that failed.
const SETTLE_MS = 1500

/**
 * search_empty: a search found nothing and the person stopped there. `words` is '' unless the
 * search came back empty; it only tells one search from the next here and is never sent.
 */
export function useSearchEmpty(tool, words) {
  const search = (words || '').trim()
  useEffect(() => {
    if (!search) return undefined
    const t = setTimeout(() => sendEvent(EVENTS.searchEmpty, { tool }), SETTLE_MS)
    return () => clearTimeout(t)
  }, [tool, search])
}
