import { useEffect } from 'react'

// The app's message sits 16 above the controls (8 above the bar on a phone) and
// moves up while it would cover your colour or the other colours.
export default function useToastPlace(layout) {
  useEffect(() => {
    const toast = document.querySelector('.toast')
    if (!toast) return undefined
    const root = document.documentElement
    const place = () => {
      const phone = layout === 'phone'
      const gap = phone ? 8 : 16
      const h = window.innerHeight
      const base = document.querySelector(phone ? '.tn-foot' : '.tn-dock')
      let up = (base ? h - base.getBoundingClientRect().top : 0) + gap
      const box = toast.getBoundingClientRect()
      const keep = [...document.querySelectorAll(phone ? '.tn-yours, .tn-others' : '.tn-yours .tn-entry, .tn-yours .tn-crs, .tn-strips')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height && r.right > box.left && r.left < box.right)
        .sort((a, b) => b.bottom - a.bottom)
      for (const r of keep) if (r.bottom > h - up - box.height && r.top < h - up) up = h - r.top + gap
      root.style.setProperty('--tn-up', `${Math.round(up)}px`)
    }
    // A message about removing a colour arrives before the scale has settled, so look again shortly after.
    let again
    const settle = () => { place(); clearTimeout(again); again = setTimeout(place, 250) }
    const watch = new MutationObserver(settle)
    watch.observe(toast, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true })
    window.addEventListener('resize', settle)
    settle()
    return () => { clearTimeout(again); watch.disconnect(); window.removeEventListener('resize', settle); root.style.removeProperty('--tn-up') }
  }, [layout])
}
