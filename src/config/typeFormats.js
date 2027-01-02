// The code formats Type Scale writes, in the order its Code panel lists them.
// CSS is the one free format; the rest come with Pro. The page, the plan facts and
// the page descriptions read this list, so the lock and the words cannot disagree.
export const TYPE_FORMATS = Object.freeze([
  Object.freeze({ id: 'css', label: 'CSS variables', short: 'CSS', free: true }),
  Object.freeze({ id: 'tailwind4', label: 'Tailwind v4', short: 'v4 theme', free: false }),
  Object.freeze({ id: 'tailwind', label: 'Tailwind v3', short: 'v3 config', free: false }),
  Object.freeze({ id: 'scss', label: 'SCSS', short: 'SCSS', free: false }),
])
export const FREE_TYPE_FORMAT = TYPE_FORMATS.find((f) => f.free)
export const PRO_TYPE_FORMATS = Object.freeze(TYPE_FORMATS.filter((f) => !f.free))

/** The format that may be shown and copied: the one asked for, or CSS when this plan does not include it. */
export const typeFormatFor = (id, isPro) => TYPE_FORMATS.find((f) => f.id === id && (f.free || isPro === true)) || FREE_TYPE_FORMAT
