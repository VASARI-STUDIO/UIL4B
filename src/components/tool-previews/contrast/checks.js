// What the Contrast preview checks and how it words the result. The page works out one ratio
// from the two colours; every note, chip and flag here is derived from that number, so changing
// the pair changes every figure and every pass or fail. Pass or fail is read on the unrounded
// ratio; the number printed is floored to one decimal, so a failing 4.46 never prints "4.5:1".

export const TEXT_NEEDS = 4.5
export const LARGE_NEEDS = 3

/** The ratio floored to one decimal (the epsilon keeps a float like 2.9999999 from dropping a tenth). */
export const floorRatio = (r) => Math.floor(r * 10 + 1e-9) / 10

/** "4.4:1" for 4.46. */
export const ratioLabel = (r) => `${floorRatio(r).toFixed(1)}:1`

/** "3:1" or "4.5:1". */
export const needsLabel = (needs) => `${needs}:1`

export const passes = (ratio, needs) => ratio >= needs

/** The Text scene's sized blocks, in page order. `weight` 700 at 18.66 px is the bold large size. */
export const TEXT_ROWS = [
  { key: 'large', px: 24, weight: 400, needs: LARGE_NEEDS, name: '24 px', style: 'regular' },
  { key: 'body', px: 16, weight: 400, needs: TEXT_NEEDS, name: '16 px', style: 'regular' },
  { key: 'bold', px: 18.66, weight: 700, needs: LARGE_NEEDS, name: '18.66 px bold', style: 'bold' },
]

/** The Form scene's two groups of parts. */
export const FORM_GROUPS = [
  { key: 'text', name: 'Text', needs: TEXT_NEEDS },
  { key: 'edge', name: 'Edges and ring', needs: LARGE_NEEDS },
]

/** One row's result: what it needs, whether the pair clears it, and the words the note prints. */
export function textResult(row, ratio) {
  const pass = passes(ratio, row.needs)
  return {
    pass,
    need: `${row.px} px ${row.style}, needs ${needsLabel(row.needs)}`,
    result: `${pass ? 'Passes' : 'Fails'} at ${ratioLabel(ratio)}`,
  }
}

/** A note for a Form part: `label` names the parts, `needs` is the threshold. */
export function partResult(label, needs, ratio, plural = true) {
  const pass = passes(ratio, needs)
  return {
    pass,
    need: `${label}, ${plural ? 'need' : 'needs'} ${needsLabel(needs)}`,
    result: `${pass ? 'Pass' : 'Fail'} at ${ratioLabel(ratio)}`,
  }
}

/** The Text footer flag. */
export function textFlag(ratio) {
  const r = ratioLabel(ratio)
  if (ratio >= TEXT_NEEDS) return { tone: 'ok', text: `Passes at every size, ${r}` }
  if (ratio >= LARGE_NEEDS) return { tone: 'error', text: `16 px fails at ${r}, needs ${needsLabel(TEXT_NEEDS)}` }
  return { tone: 'error', text: `Fails at every size, ${r}. Even 24 px needs ${needsLabel(LARGE_NEEDS)}` }
}

/** The Form footer flag. */
export function formFlag(ratio) {
  const r = ratioLabel(ratio)
  if (ratio >= TEXT_NEEDS) return { tone: 'ok', text: `Every part passes, ${r}` }
  if (ratio >= LARGE_NEEDS) return { tone: 'error', text: `Text fails at ${r}, needs ${needsLabel(TEXT_NEEDS)}. Edges and the ring pass` }
  return { tone: 'error', text: `Every part fails at ${r}. Edges need ${needsLabel(LARGE_NEEDS)}, text ${needsLabel(TEXT_NEEDS)}` }
}

/** Legend chips for a scene: swatch is the text colour, the ratio slot says what each needs. */
export function textLegend(fg) {
  return TEXT_ROWS.map((r) => ({ key: r.key, name: r.name, swatch: fg, ratio: `needs ${needsLabel(r.needs)}` }))
}
export function formLegend(fg) {
  return [
    { key: 'text', name: 'Text', swatch: fg, ratio: `needs ${needsLabel(TEXT_NEEDS)}` },
    { key: 'edge', name: 'Edges and ring', swatch: fg, ratio: `needs ${needsLabel(LARGE_NEEDS)}` },
  ]
}
