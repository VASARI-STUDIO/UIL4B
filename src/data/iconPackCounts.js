// The two icon-set counts the home page states, without the pack table behind them.
//
// spectrumFacts.js is loaded with the home page, and importing iconPackTiers.js to
// count its rows puts the whole table (every pack, tier and note) in the entry chunk.
// So the counts are copied here, and tests/unit/icon-pack-counts-mirror-tiers.test.js
// fails if either one drifts from the table.

/** Every pack in the Icon Library. */
export const ICON_PACK_TOTAL = 51
/** The packs the free plan opens. */
export const ICON_PACK_FREE = 32
/** Every icon in the packs whose icons are counted (iconPackCounts.generated.js). */
export const ICON_TOTAL = 140849
