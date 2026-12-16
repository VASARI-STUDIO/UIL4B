// Line length in characters, measured from a rendered paragraph. The average character is the
// width of the lowercase alphabet divided by 26, so the count follows the face actually drawn.
// Widths come from layout (offsetWidth), which a scaled preview does not change.

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'

/** Characters that fit on one line: the paragraph's width over the average letter width. */
export function charsPerLine(paragraphWidth, alphabetWidth) {
  if (!(paragraphWidth > 0) || !(alphabetWidth > 0)) return 0
  return Math.round(paragraphWidth / (alphabetWidth / ALPHABET.length))
}

/** Measure a paragraph element in place. Returns 0 when it cannot be measured. */
export function measureLineChars(paragraph) {
  if (!paragraph) return 0
  const probe = document.createElement('span')
  probe.textContent = ALPHABET
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
  paragraph.appendChild(probe)
  const chars = charsPerLine(paragraph.clientWidth, probe.offsetWidth)
  probe.remove()
  return chars
}

/** A line over 90 or under 35 characters is hard to read; the article's footer says so. */
export function lineFlag(chars) {
  if (!chars) return null
  if (chars > 90) return `Body line is ${chars} characters, over 90`
  if (chars < 35) return `Body line is ${chars} characters, under 35`
  return null
}
