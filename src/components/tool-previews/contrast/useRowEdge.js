// Ends the first view of a scrolling scene in the gap between two rows, so its last line is never cut
// through its middle. Only the opening view is trimmed: once the page scrolls, it runs to the edge.
import { useEffect } from 'react'

const MOST = 48 // px: past this the gap under the page would look like a fault of its own
const MOST_WITH_FIELD = 72 // a label leaves with the field it names

/** How much to trim from `bottom` so no row in `rows` ({ top, bottom }) crosses the edge; 0 if it can't. */
export function rowTrim(rows, bottom, most = MOST) {
  let edge = bottom
  for (let moved = true; moved;) {
    moved = false
    for (const row of rows) {
      if (row.top < edge && row.bottom > edge) { edge = row.top - 1; moved = true }
    }
    if (bottom - edge > most) return 0
  }
  return Math.max(0, Math.round(bottom - edge))
}

const isField = (el) => Boolean(el) && el.getBoundingClientRect().height <= 72 && parseFloat(getComputedStyle(el).borderTopWidth) > 0

function rowsOf(stage, withField) {
  return [...stage.querySelectorAll('.tp-viewport *')].flatMap((el) => {
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) {
      // Tight headings overlap their own lines, so each line counts from its letters, not its box.
      const lines = [...el.getClientRects()].map((r) => ({ top: r.top + r.height * 0.1, bottom: r.bottom - r.height * 0.1 }))
      const field = withField && isField(el.nextElementSibling) ? el.nextElementSibling.getBoundingClientRect() : null
      return field && lines.length === 1 && field.top >= lines[0].bottom ? [{ top: lines[0].top, bottom: field.bottom + 4 }] : lines
    }
    // A field, chip or message is a row too, with room for its focus ring; a card or a photo is not.
    const box = el.getBoundingClientRect()
    if (box.height > 72) return []
    const look = getComputedStyle(el)
    if (!parseFloat(look.borderTopWidth) && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(look.backgroundColor)) return []
    return [{ top: box.top - 4, bottom: box.bottom + 4 }]
  })
}

export default function useRowEdge(cardRef, key) {
  useEffect(() => {
    const card = cardRef.current
    const stage = card?.querySelector('.tp-stage')
    if (!stage) return undefined
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const opening = stage.scrollTop < 2 && stage.scrollHeight > stage.clientHeight + 2
        const { bottom } = stage.getBoundingClientRect()
        const trim = opening ? rowTrim(rowsOf(stage, true), bottom, MOST_WITH_FIELD) || rowTrim(rowsOf(stage, false), bottom) : 0
        stage.style.clipPath = trim ? `inset(0 0 ${trim}px 0)` : ''
      })
    }
    const sizes = new ResizeObserver(measure)
    sizes.observe(stage)
    const page = stage.querySelector('.tp-viewport')
    if (page) sizes.observe(page)
    stage.addEventListener('scroll', measure, { passive: true })
    document.fonts?.ready.then(measure).catch(() => {})
    measure()
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      stage.removeEventListener('scroll', measure)
      stage.style.clipPath = ''
    }
  }, [cardRef, key])
}
