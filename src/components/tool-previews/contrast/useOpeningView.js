// Marks the card while its scene is at the top with more to see. The page then ends above "More below",
// between two lines and never through one; once it scrolls, that and the button go and the page runs to the edge.
import { useEffect, useState } from 'react'

const FADE = 24 // the longest the fade gets
const CLEAR = 12 // from the last line to the button
const REACH = 160 // the most that is held back to keep a line whole

/** Where the page ends: `cover` is the height held back from the stage's foot, `solid` the part of it with no fade. */
function ending(stage) {
  const foot = stage.getBoundingClientRect().bottom
  const button = stage.closest('.tp-frame')?.querySelector('.tp-more')?.getBoundingClientRect()
  const limit = (button?.height ? button.top : foot - 60) - CLEAR
  // Every line of words, and every field and button, that must not be cut.
  const spans = []
  const add = (r) => { if (r.height && r.bottom > limit - REACH && r.top < foot) spans.push([r.top, r.bottom]) }
  const range = document.createRange()
  stage.querySelectorAll('.tp-viewport').forEach((page) => {
    const words = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
    while (words.nextNode()) {
      if (!words.currentNode.data.trim()) continue
      range.selectNodeContents(words.currentNode)
      ;[...range.getClientRects()].forEach(add)
    }
    page.querySelectorAll('[data-role~="ui"],[data-role~="edge"],[data-role~="button-label"],.al-toast').forEach((el) => add(el.getBoundingClientRect()))
  })
  spans.sort((a, b) => a[0] - b[0])
  let last = limit - REACH
  let from = null
  let to = limit
  for (const [top, bottom] of [...spans, [foot, foot]]) {
    if (last <= limit && top - last >= 3) { from = last; to = Math.min(top, limit) }
    last = Math.max(last, bottom)
    if (last > limit) break
  }
  if (from === null || to <= from) return { cover: foot - limit + FADE, solid: foot - limit }
  return { cover: foot - Math.max(from, to - FADE), solid: foot - to }
}

/** Returns the height held back, or 0 once the page runs to the edge. */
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
      const { cover, solid } = ending(stage)
      card.style.setProperty('--ctd-cover', `${Math.round(cover)}px`)
      card.style.setProperty('--ctd-solid', `${Math.ceil(solid) + 1}px`)
      setHeld(Math.round(cover))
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
