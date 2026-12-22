import { useLayoutEffect, useState } from 'react'

// On a tablet a preview frame is far narrower than its desktop page, and scaling the page down
// left text unreadable. So from 768 to 1024 the page's logical width is the frame's own width.
// Null anywhere else.
export default function useTabletPageSize(ref, view) {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const query = window.matchMedia('(min-width: 768px) and (max-width: 1024px)')
    const run = () => setWidth(query.matches ? el.clientWidth : 0)
    run()
    const observer = new ResizeObserver(run)
    observer.observe(el)
    query.addEventListener('change', run)
    return () => { observer.disconnect(); query.removeEventListener('change', run) }
  }, [ref, view])
  return width ? { width, height: 200 } : null
}
