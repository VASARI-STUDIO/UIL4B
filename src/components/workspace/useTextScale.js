import { useCallback } from 'react'

/**
 * How much larger than asked for text is drawn: a phone's or a browser's own text size, which neither media queries nor
 * em units see. A hidden 100px letter is measured (a small one rounds) and the answer goes on the element as --big (1 is normal), so
 * workspace.css can give enlarged words wider columns; from 1.3 it also gets data-big, for layouts that have to change. Returns the ref for that element.
 */
export default function useTextScale() {
  return useCallback((root) => {
    if (!root || typeof ResizeObserver === 'undefined') return undefined
    const letter = document.createElement('i')
    letter.className = 'ws-letter'
    letter.setAttribute('aria-hidden', 'true')
    letter.textContent = 'M'
    document.body.append(letter)
    const watcher = new ResizeObserver(() => {
      const big = letter.offsetHeight / 100
      // A larger default font size in the browser moves rem sizes by itself, so it counts for the layout and not for --big.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
      root.toggleAttribute('data-big', big * rem >= 1.3)
      if (big > 1.05) root.style.setProperty('--big', big.toFixed(2))
      else root.style.removeProperty('--big')
    })
    watcher.observe(letter)
    return () => { watcher.disconnect(); letter.remove() }
  }, [])
}
