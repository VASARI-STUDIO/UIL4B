import { TOOL_COUNT } from '../spectrum/spectrumFacts.js'
import { ICON_PACK_TOTAL, ICON_TOTAL } from '../../data/iconPackCounts.js'
import { FONT_TOTAL } from '../../data/fontCount.js'
import { LIBRARY_TOTALS } from '../../data/libraryTotals.js'

// The four figures of the proof bar, in the order it prints them. Each is counted from the product itself; none is about
// customers, because nothing measures that. home-proof.test.js counts every one again from its source.
export const PROOF_ROWS = Object.freeze([
  { n: ICON_TOTAL, label: `icons to search, in ${ICON_PACK_TOTAL} sets` },
  { n: FONT_TOTAL, label: 'typefaces to browse and pair' },
  { n: LIBRARY_TOTALS.palettes + LIBRARY_TOTALS.gradients, label: 'palettes and gradients, ready to use' },
  { n: TOOL_COUNT, label: 'design tools, all in one app' },
])
