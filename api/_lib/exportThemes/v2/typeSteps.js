// The type steps a person set (design.typeScale: base size, ratio, line height, letter spacing) laid over a theme's step list, so a page that
// lists the steps prints their numbers. `size`, `line` and `ls` stay true; `draw` and `drawLine` are what a page may draw, kept inside a row,
// so a huge or tiny scale neither overflows nor overlaps (the printed numbers are never the drawn ones' stand-in).
const TOKEN_OF = { Display: 'headline', Title: 'title', Lead: 'title-s', Body: 'body', Strong: 'control', Label: 'label', Mono: 'caption' }
// Each kit names its steps its own way; a step the person's scale has no name for keeps the kit's own number.
const TOKEN_MAPS = {
  '42-fieldwork': { Divider: 'headline', Reading: 'title', Display: 'title', Clause: 'title-s', Lead: 'title-s', Body: 'body', Strong: 'control', Label: 'label', Mono: 'caption' },
  '43-daybook': { Headline: 'headline', Lead: 'title-s', Body: 'body', Label: 'label', Value: 'caption', Foot: 'caption' },
}
const ROW_MAX = 48, WIDTH_MAX = 560

/** True when the saved type scale carries a base size or a ratio the person chose. */
export const ownTypeScale = (ts) => !!ts && typeof ts === 'object' && [ts.base, ts.ratio].some((v) => v !== null && v !== '' && Number.isFinite(Number(v)))

/** The theme's step list with the person's size, line and tracking in each step it names, and the size to draw. */
export function typeSteps(steps, uiType, themeId) {
  const map = TOKEN_MAPS[themeId] || TOKEN_OF
  const by = Object.fromEntries((uiType || []).map((u) => [u.token, u]))
  return steps.map((u) => {
    const own = by[map[u.name]]
    if (!own) return u
    const text = String(u.sample || ''), fit = text ? Math.floor(WIDTH_MAX / (text.length * 0.6)) : ROW_MAX
    const draw = Math.max(12, Math.min(own.size, ROW_MAX, fit))
    return { ...u, size: own.size, line: own.line, ls: own.tracking || 0, weight: u.name === 'Body' || u.name === 'Lead' ? own.weight : u.weight, draw, drawLine: Math.round(draw * (own.line / own.size)) }
  })
}
