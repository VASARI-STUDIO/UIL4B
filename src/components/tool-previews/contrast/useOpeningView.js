// Marks the card while its scene is at the top with more to see. The page then ends above "More below",
// between two blocks (or two lines of a long one) and never through one; once it scrolls, that and the button go and the page runs to the edge.
import { useEffect, useState } from 'react'

const CLEAR = 8 // from the last line to the button
const REACH = 160 // the most that is held back to keep a line whole
const REACH_BOX = 240 // and to keep a box whole, when nothing nearer does

// Fields with their label, and boxes with an edge: half of one looks like a mistake.
const BLOCKS = '.su-f,.fm-f,.al-alert,.al-toast,.pc-seg'

/** Where the page ends, from the stage's foot: `cover` is the height held back, `rings` where outlines close. */
function ending(stage) {
  const end = endOf(stage, true) || endOf(stage, true, REACH_BOX) || endOf(stage, false)
  return besideHeadline(stage, end.cover) || end
}

/** How much of a line's box, as a share of its height, is empty above its tallest letters and under the tail of a g. */
function letters(el) {
  const ctx = document.createElement('canvas').getContext('2d')
  const { fontStyle, fontWeight, fontFamily } = getComputedStyle(el)
  ctx.font = `${fontStyle} ${fontWeight} 100px ${fontFamily}`
  const m = ctx.measureText('dhlgpy')
  const box = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
  return { above: (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) / box, under: (m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) / box }
}

/** With large text the headline's close-set lines read as one block that does not fit, and holding it back would leave
 *  the page bare. So when the page would end above its headline, or through one of its lines, it ends after the last
 *  headline line that fits instead. */
function besideHeadline(stage, cover) {
  const head = stage.querySelector('.tp-viewport :is(h1,h2)')
  if (!head) return null
  const foot = stage.getBoundingClientRect().bottom
  const button = stage.closest('.tp-frame')?.querySelector('.tp-more')?.getBoundingClientRect()
  const limit = (button?.height ? button.top : foot - 60) - CLEAR
  const range = document.createRange()
  range.selectNodeContents(head)
  const { above, under } = letters(head)
  const lines = [...range.getClientRects()].filter((r) => r.height)
    .map((r) => ({ top: r.top + r.height * above, bottom: r.bottom - r.height * under })).sort((x, y) => x.top - y.top)
  if (!lines.length) return null
  const end = foot - cover
  const fits = lines.filter((r) => r.bottom <= limit)
  const cut = lines.some((r) => r.top < end && r.bottom > end)
  if (!cut && (lines[0].top < end || !fits.length)) return null
  const next = lines[fits.length]
  const last = fits.at(-1)
  let to
  if (!last) to = next.top - 4
  else to = next ? (last.bottom + next.top) / 2 : last.bottom + 1
  return { cover: foot - to, rings: foot - to }
}

function endOf(stage, whole, reach = REACH) {
  const foot = stage.getBoundingClientRect().bottom
  const button = stage.closest('.tp-frame')?.querySelector('.tp-more')?.getBoundingClientRect()
  const limit = (button?.height ? button.top : foot - 60) - CLEAR
  // Every line of words, and every field and button, that must not be cut.
  const spans = []
  const add = (r) => { if (r.height && r.bottom > limit - reach && r.top < foot) spans.push([r.top, r.bottom]) }
  const range = document.createRange()
  stage.querySelectorAll('.tp-viewport').forEach((page) => {
    const words = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
    while (words.nextNode()) {
      if (!words.currentNode.data.trim()) continue
      range.selectNodeContents(words.currentNode)
      ;[...range.getClientRects()].forEach(add)
    }
    // A narrow strip of the alert's photo says nothing, so the page ends before the photo instead.
    if (whole) page.querySelectorAll('.is-narrow .al-photo').forEach((el) => {
      const { top, bottom } = el.getBoundingClientRect()
      if (limit - top < 96) add({ top, bottom, height: bottom - top })
    })
    if (whole) page.querySelectorAll(BLOCKS).forEach((el) => {
      // A field is its label and its box; the help under it is a line of its own.
      const { top, bottom } = el.getBoundingClientRect()
      const end = el.querySelector(':scope > .su-in, :scope > .fm-in')?.getBoundingClientRect().bottom ?? bottom
      add({ top, bottom: end, height: end - top })
    })
    page.querySelectorAll('[data-role~="ui"],[data-role~="edge"],[data-role~="button-label"],.al-toast').forEach((el) => add(el.getBoundingClientRect()))
  })
  spans.sort((a, b) => a[0] - b[0])
  let last = limit - reach
  let from = null
  let to
  for (const [top, bottom] of [...spans, [foot, foot]]) {
    if (last <= limit && top - last >= 3) { from = last; to = Math.min(top, limit) }
    last = Math.max(last, bottom)
    if (last > limit) break
  }
  if (from === null || to <= from) return whole ? null : { cover: foot - limit, rings: foot - limit }
  return { cover: foot - to + 1, rings: Math.max(foot - to + 1, foot - from - 8) }
}

/** Returns the height at the foot where no outline is drawn, or 0 once the page runs to the edge. */
export default function useOpeningView(cardRef, key) {
  const [held, setHeld] = useState(0)
  useEffect(() => {
    const card = cardRef.current
    const stage = card?.querySelector('.tp-stage')
    if (!stage) return undefined
    const measure = () => {
      const opening = stage.scrollTop < 2 && stage.scrollHeight > stage.clientHeight + 8
      // The button leaves with the fade, so the keyboard's place moves to the page it scrolled.
      if (!opening && document.activeElement?.classList.contains('tp-more')) stage.focus({ preventScroll: true })
      card.toggleAttribute('data-opening', opening)
      // The fade is the page's, so it is as wide as the page and not the space round it.
      const at = stage.querySelector('.tp-viewport')?.getBoundingClientRect()
      if (!at) return
      card.style.setProperty('--ctd-page-x', `${at.left - stage.getBoundingClientRect().left}px`)
      card.style.setProperty('--ctd-page-w', `${at.width}px`)
      if (!opening) { setHeld(0); return }
      const { cover, rings } = ending(stage)
      card.style.setProperty('--ctd-cover', `${Math.round(cover)}px`)
      card.style.setProperty('--ctd-rings', `${Math.round(rings)}px`)
      setHeld(Math.round(rings))
    }
    let live = true
    // The scene's faces land late and move its lines.
    document.fonts?.ready.then(() => { if (live) measure() })
    const sizes = new ResizeObserver(measure)
    sizes.observe(stage)
    // A new scene arrives after this runs and can be shorter, so each one is watched as it lands.
    const watch = () => stage.querySelectorAll('.tp-viewport, .ctd-pg').forEach((el) => sizes.observe(el))
    const scenes = new MutationObserver(() => { watch(); measure() })
    scenes.observe(stage, { childList: true, subtree: true })
    watch()
    stage.addEventListener('scroll', measure, { passive: true })
    measure()
    return () => { live = false; sizes.disconnect(); scenes.disconnect(); stage.removeEventListener('scroll', measure) }
  }, [cardRef, key])
  return held
}
