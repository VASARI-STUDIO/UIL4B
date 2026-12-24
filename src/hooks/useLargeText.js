import { useEffect, useState } from 'react'

// Whether text is drawn much larger than the page asks for: a phone's or a browser's own text size. Media queries don't see it, so a
// hidden line set at 16px is measured. `ref` goes on that line (an element with the class `xk-probe`).
export const isLargeText = (height) => height >= 16 * 1.3

export default function useLargeText(ref) {
  const [large, setLarge] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => setLarge(isLargeText(el.offsetHeight))
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return large
}
