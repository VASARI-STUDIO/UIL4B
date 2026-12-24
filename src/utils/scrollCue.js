// Marks a scrolling body that has more below it, so the CSS can fade its bottom
// edge. A ref callback with a cleanup: it measures on mount, on scroll and when
// the body resizes, and writes one data attribute straight to the element
// rather than through React state.
export default function scrollCue(el) {
  if (!el) return undefined
  const check = () => {
    el.dataset.more = el.scrollHeight - el.scrollTop - el.clientHeight > 4 ? 'true' : 'false'
  }
  check()
  el.addEventListener('scroll', check, { passive: true })
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null
  ro?.observe(el)
  // Rows that arrive after mount (a list fetched late) change the scroll height
  // without resizing the body, so watch its content too.
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(check) : null
  mo?.observe(el, { childList: true, subtree: true })
  return () => {
    el.removeEventListener('scroll', check)
    ro?.disconnect()
    mo?.disconnect()
  }
}
