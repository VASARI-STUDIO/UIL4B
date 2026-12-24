// Splits a Pro line into runs so the figure a buyer compares can be set in full
// ink and a heavier weight: "30 generations a day" gives 30, "Any export size
// from 8 to 1024px" gives "8 to 1024px", "All 101 palettes" gives "All 101".
// What Free gives ("up from 5 and 40") stays quiet: only what Pro gives is lifted.
// The split runs on the live strings, so no copy is marked up by hand. DOM-free,
// so a test can call it.

const FIGURE = /((?:\ball )?\b\d+(?: to \d+)?(?:px)?|\bunlimited\b|\bno cap\b)/i
const FREE_SIDE = ', up from '

/** `[{ text, strong }]` in reading order; the runs join back to the same string. */
export function proFigures(text) {
  const line = String(text ?? '')
  const cut = line.indexOf(FREE_SIDE)
  const lead = cut < 0 ? line : line.slice(0, cut)
  const runs = lead
    .split(FIGURE)
    .filter(Boolean)
    .map((part) => ({ text: part, strong: FIGURE.test(part) }))
  return cut < 0 ? runs : [...runs, { text: line.slice(cut), strong: false }]
}
