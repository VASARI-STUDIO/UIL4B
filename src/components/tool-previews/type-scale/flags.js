// The checks the Type Scale preview reports, worked out from the scale itself.

export const MIN_TEXT_PX = 12

const trim = (n) => String(+(+n).toFixed(2))

/** Steps whose size at the previewed width is under 12 px, smallest first. */
export function smallSteps(steps) {
  return steps.filter((s) => s.previewPx < MIN_TEXT_PX).sort((a, b) => a.previewPx - b.previewPx)
}

/** Whole lines a block of text takes, from its height and its line height in px. */
export function lineCount(height, lineHeightPx) {
  if (!(height > 0) || !(lineHeightPx > 0)) return 0
  return Math.round(height / lineHeightPx)
}

/**
 * The worst failing check, in words, or null. Under 12 px comes first; on a phone a heading that
 * takes more than two lines is next. `lines` maps a step name to the lines its heading takes.
 */
export function stepFlag(steps, { phone = false, lines = {} } = {}) {
  const small = smallSteps(steps)
  if (small.length) {
    const s = small[0]
    const more = small.length > 1 ? ` (${small.length - 1} more under 12 px)` : ''
    return `${s.name} is ${trim(s.previewPx)} px, under 12 px${more}`
  }
  if (phone) {
    const long = steps.filter((s) => s.role === 'heading' && lines[s.name] > 2)
      .sort((a, b) => lines[b.name] - lines[a.name])[0]
    if (long) return `${long.name} takes ${lines[long.name]} lines`
  }
  return null
}
