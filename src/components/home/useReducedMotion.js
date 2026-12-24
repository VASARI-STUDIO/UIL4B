import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../spectrum/reducedMotion.js'

/** Reduced motion, read on mount and kept in step with the app setting and the system. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    const sync = () => setReduced(prefersReducedMotion())
    sync()
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    if (mq && mq.addEventListener) mq.addEventListener('change', sync)
    const attr = new MutationObserver(sync)
    attr.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduced-motion'] })
    return () => {
      if (mq && mq.removeEventListener) mq.removeEventListener('change', sync)
      attr.disconnect()
    }
  }, [])
  return reduced
}
