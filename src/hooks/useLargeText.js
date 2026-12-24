import { useEffect, useState } from 'react'

// How much larger than asked for text is drawn: a phone's or a browser's own text size. Media queries don't see it, so a hidden line
// set at 16px is measured. '' as asked for, 'some' from the first step up, 'more' from about a third larger. `ref` goes on that line
// (an element with the class `xk-probe`).
export const textSize = (height) => (height >= 16 * 1.35 ? 'more' : height >= 17 ? 'some' : '')

export default function useLargeText(ref) {
  const [large, setLarge] = useState('')
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => setLarge(textSize(el.offsetHeight))
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return large
}
