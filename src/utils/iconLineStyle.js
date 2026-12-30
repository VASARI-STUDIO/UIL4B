// The icon editor's line choices: how a stroke ends and how its corners turn. DOM-free so the
// rules are testable on their own.

/** Stroke ends, in the order the Ends row shows them. `v` is the SVG stroke-linecap value. */
export const LINE_ENDS = Object.freeze([
  Object.freeze({ v: 'round', name: 'Round' }),
  Object.freeze({ v: 'butt', name: 'Flat' }),
  Object.freeze({ v: 'square', name: 'Square' }),
])

/** Stroke corners, in the order the Corners row shows them. `v` is the SVG stroke-linejoin value. */
export const LINE_CORNERS = Object.freeze([
  Object.freeze({ v: 'round', name: 'Round' }),
  Object.freeze({ v: 'miter', name: 'Sharp' }),
  Object.freeze({ v: 'bevel', name: 'Bevel' }),
])

export const DEFAULT_LINE_CAP = 'round'
export const DEFAULT_LINE_JOIN = 'round'

/**
 * Whether an ends and corners pair needs Pro. Anything other than round ends with round corners
 * does. Missing values read as the default.
 */
export function isProLineStyle(cap = DEFAULT_LINE_CAP, join = DEFAULT_LINE_JOIN) {
  return cap !== DEFAULT_LINE_CAP || join !== DEFAULT_LINE_JOIN
}
