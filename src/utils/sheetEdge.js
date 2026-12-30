import { panelCut } from '../components/menu/menuModel.js'

// A phone sheet with more rows than room ends part way through a line of words, never between two,
// so nobody takes what shows for the whole list. `words` selects the words in its rows. Lines are
// measured as they are drawn, and again when the screen, the text or the rows change. It only ever
// makes the sheet shorter than its own max-height. Returns a cleanup.
export default function sheetEdge(el, words) {
  if (!el) return undefined
  const cut = () => {
    const from = el.scrollTop
    el.style.maxHeight = ''
    const top = el.getBoundingClientRect().top + el.clientTop - el.scrollTop
    const range = document.createRange()
    const lines = [...el.querySelectorAll(words)].flatMap((label) => {
      range.selectNodeContents(label)
      return [...range.getClientRects()].filter((r) => r.height > 6).map((r) => ({ top: r.top - top, height: r.height }))
    }).sort((a, b) => a.top - b.top)
    const edge = panelCut(lines, el.clientHeight)
    if (edge) el.style.maxHeight = `${edge + el.offsetHeight - el.clientHeight}px`
    if (el.scrollTop !== from) el.scrollTop = from
  }
  // The sheet's children, not the sheet: setting its height must not measure it again.
  const sizes = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(cut) : null
  const watch = () => { sizes?.disconnect(); for (const child of el.children) sizes?.observe(child) }
  const rows = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => { watch(); cut() }) : null
  cut()
  watch()
  rows?.observe(el, { childList: true, subtree: true })
  window.addEventListener('resize', cut)
  return () => {
    sizes?.disconnect()
    rows?.disconnect()
    window.removeEventListener('resize', cut)
    el.style.maxHeight = ''
  }
}
