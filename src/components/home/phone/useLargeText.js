import { useEffect } from 'react'

// Phones can enlarge text without changing the page's width, which no media query reports. One hidden
// 16px letter is measured instead: once it is drawn well above 16px, <html data-large-text> lets
// home-phone-large.css give the two-column parts a single column.
const DRAWN_AT = 16
const LARGE = 1.4
// From here up, <html data-text-grown> lets a row that only just fits take a second line.
const GROWN = 1.1

export function useLargeText() {
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined
    const root = document.documentElement
    const letter = document.createElement('span')
    letter.textContent = 'M'
    letter.setAttribute('aria-hidden', 'true')
    letter.className = 'phone-text-probe'
    document.body.append(letter)
    const watch = new ResizeObserver(() => {
      root.toggleAttribute('data-large-text', letter.offsetHeight >= DRAWN_AT * LARGE)
      root.toggleAttribute('data-text-grown', letter.offsetHeight >= DRAWN_AT * GROWN)
    })
    watch.observe(letter)
    return () => {
      watch.disconnect()
      letter.remove()
      root.removeAttribute('data-large-text')
      root.removeAttribute('data-text-grown')
    }
  }, [])
}
