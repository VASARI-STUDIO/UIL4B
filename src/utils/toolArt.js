// A tool's picture, drawn at two sizes: one for an ordinary screen and one for a sharp one. The menu
// tiles are at most 248px wide, and a strip holds 24 frames, so a larger file costs far more to unpack
// than it shows.

/** The still, as the attributes an <img> takes. */
export const stillOf = (id) => ({ srcSet: `/tool-art/${id}-256-rest.webp 1x, /tool-art/${id}-480-rest.webp 2x`, src: `/tool-art/${id}-256-rest.webp` })

/** The strip of frames it plays, the same size the browser picks for the still. */
export const stripOf = (id, density = typeof window === 'undefined' ? 1 : window.devicePixelRatio) => `/tool-art/${id}-${density > 1.41 ? 480 : 256}.avif`
