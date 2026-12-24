import { useLayoutEffect } from 'react'

// Text set larger than the bar was drawn for (a reader's own text size) gives way in this
// order: the search field narrows, then only its icon, then tighter sides, then the page
// names move into one Menu button. At normal size the first step fits, so nothing changes.
const STEPS = ['', 'short', 'icon', 'tight', 'menu']

const shown = (el) => el.getClientRects().length > 0

function fits(inner) {
  const dests = inner.querySelector('.pnav-dests')
  const actions = inner.querySelector('.pnav-actions')
  const edge = inner.getBoundingClientRect().right - parseFloat(getComputedStyle(inner).paddingRight) + 0.5
  if ([...actions.children].some((el) => shown(el) && el.getBoundingClientRect().right > edge)) return false
  // The field's own words have to fit inside it too.
  const find = actions.querySelector('.pnav-find')
  if (find && find.scrollWidth > find.clientWidth + 1) return false
  return !shown(dests) || dests.getBoundingClientRect().right <= actions.getBoundingClientRect().left + 0.5
}

export default function useBarFit(navRef) {
  useLayoutEffect(() => {
    const nav = navRef.current
    const inner = nav?.querySelector('.pnav-inner')
    if (!inner || typeof ResizeObserver === 'undefined') return undefined
    const fit = () => {
      for (const step of STEPS) {
        nav.dataset.fit = step
        if (fits(inner)) return
      }
    }
    fit()
    const watch = new ResizeObserver(fit)
    for (const part of [inner, ...inner.querySelectorAll('.pnav-dests, .pnav-actions')]) watch.observe(part)
    return () => watch.disconnect()
  }, [navRef])
}
