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

// One entry per line of text. A heading's box holds all its lines, and tight lines overlap, so each
// line is read from the text itself and counts no taller than the line height it is set at.
function linesOf(el, scale) {
  const range = document.createRange()
  range.selectNodeContents(el)
  const set = parseFloat(getComputedStyle(el).lineHeight) * scale || Infinity
  return [...range.getClientRects()].filter((r) => r.height).map((r) => {
    const middle = (r.top + r.bottom) / 2
    const half = Math.min(r.height * 0.8, set) / 2
    return { top: middle - half, bottom: middle + half }
  })
}

function rowsOf(stage, withField) {
  const page = stage.querySelector('.tp-viewport')
  const scale = page?.offsetWidth ? page.getBoundingClientRect().width / page.offsetWidth : 1
  return [...stage.querySelectorAll('.tp-viewport *')].flatMap((el) => {
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) {
      const lines = linesOf(el, scale)
      // An outline round the text belongs to its first line, so it leaves the view with it.
      const look = getComputedStyle(el)
      if (lines.length && look.outlineStyle === 'solid') lines[0].top = Math.min(lines[0].top, el.getBoundingClientRect().top - (parseFloat(look.outlineOffset) + 3) * scale)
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
        // The role outlines are a layer over the page: they leave with the row they frame.
        card.style.setProperty('--sc-row-trim', `${trim ? trim + 2 : 0}px`)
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
      card.style.removeProperty('--sc-row-trim')
    }
  }, [cardRef, key])
}
