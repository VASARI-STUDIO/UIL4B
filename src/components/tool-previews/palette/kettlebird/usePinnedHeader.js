// Keeps the site's header at the top of the preview while it scrolls. position:sticky cannot: the stage scales the
// scene, and a browser works sticky out at full size, so the header would drift. Here it follows the stage's own scroll
// at the true scale: as a scroll-driven animation (nothing runs per frame), or a scroll listener where there is none.
import { useEffect } from 'react'

/** Where the visible part of the stage starts and how tall it is, in scene px. */
export function stageView(root) {
  const box = root?.closest('.tp-stage')
  if (!box) return null
  // Measured against the stage, so a preview still growing open (a scale on its dialog) does not count.
  const drawn = (e) => e.getBoundingClientRect().width / e.offsetWidth
  const scale = drawn(root) / drawn(box) || 1
  return { box, scale, top: box.scrollTop / scale, height: box.clientHeight / scale }
}

export default function usePinnedHeader(root) {
  useEffect(() => {
    const el = root.current
    const box = el?.closest('.tp-stage')
    const nav = el?.querySelector('.kb-nav')
    if (!box || !nav) return undefined
    const driven = CSS.supports('animation-timeline: scroll()')
    const follow = () => { nav.style.transform = `translateY(${Math.max(0, stageView(el).top - nav.offsetTop)}px)` }
    const measure = () => {
      // What is left of the screen under the pinned header: the night photograph is never taller.
      el.style.setProperty('--kb-view', `${Math.floor(stageView(el).height - nav.offsetHeight)}px`)
      if (!driven) return follow()
      const { scale } = stageView(el)
      const max = box.scrollHeight - box.clientHeight
      const from = nav.offsetTop * scale
      nav.style.setProperty('--kb-from', `${from}px`)
      nav.style.setProperty('--kb-to', `${Math.max(0, max / scale - nav.offsetTop)}px`)
      nav.toggleAttribute('data-pin', max > from + 1)
      return undefined
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    watch.observe(el)
    if (el.closest('.tp-fitted')) watch.observe(el.closest('.tp-fitted'))
    if (!driven) box.addEventListener('scroll', follow, { passive: true })
    // Tabbing back up the page: a control the header would cover comes out from under it.
    const uncover = (e) => {
      const at = e.target
      if (at.tabIndex < 0 || !at.matches(':focus-visible') || !at.closest('.kb-page') || nav.contains(at)) return
      requestAnimationFrame(() => {
        const hidden = nav.getBoundingClientRect().bottom + 12 - at.getBoundingClientRect().top
        if (hidden > 0 && box.scrollTop > 0) box.scrollTop -= hidden
      })
    }
    el.addEventListener('focusin', uncover)
    return () => { watch.disconnect(); box.removeEventListener('scroll', follow); el.removeEventListener('focusin', uncover) }
  }, [root])
}
