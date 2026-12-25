// A contrast ratio as people read it: cut to its decimals, never rounded up. A pair at 4.46:1 misses the 4.5:1
// limit, so it must not read "4.5:1" beside the word that says it fails (or, worse, one that says it passes).
export const cutRatio = (ratio, places = 2) => Math.floor(ratio * 10 ** places + 1e-9) / 10 ** places
export const shownRatio = (ratio, places = 2) => cutRatio(ratio, places).toFixed(places)
