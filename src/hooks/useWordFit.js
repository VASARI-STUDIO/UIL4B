import { useLayoutEffect } from 'react'

// With large text, sets `--word-fit` on a display name so its longest word fits its box:
// the name wraps between words and no word is cut or broken. The style reads it as a zoom.
export default function useWordFit(ref, on, label) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!on || !el) return undefined
    const fit = () => {
      let scale = 1
      el.style.removeProperty('overflow-wrap')
      el.style.setProperty('--word-fit', '1')
      while (scale > 0.3 && el.scrollWidth > el.clientWidth + 1) {
        scale *= 0.94
        el.style.setProperty('--word-fit', String(scale))
      }
      if (el.scrollWidth > el.clientWidth + 1) el.style.setProperty('overflow-wrap', 'anywhere')
    }
    fit()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    ro?.observe(el.parentElement)
    document.fonts?.addEventListener?.('loadingdone', fit)
    return () => {
      ro?.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', fit)
      el.style.removeProperty('--word-fit')
      el.style.removeProperty('overflow-wrap')
    }
  }, [ref, on, label])
}
