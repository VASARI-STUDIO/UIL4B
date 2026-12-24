// Marks the card while its scene is at the top with more to see. The page then fades out under
// "More below"; once it scrolls, both go and the page runs to the edge.
import { useEffect } from 'react'

export default function useOpeningView(cardRef, key) {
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
    }
    const sizes = new ResizeObserver(measure)
    sizes.observe(stage)
    const page = stage.querySelector('.tp-viewport')
    if (page) sizes.observe(page)
    stage.addEventListener('scroll', measure, { passive: true })
    measure()
    return () => { sizes.disconnect(); stage.removeEventListener('scroll', measure) }
  }, [cardRef, key])
}
