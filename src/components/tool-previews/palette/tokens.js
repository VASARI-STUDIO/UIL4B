// What a palette becomes in a UI. The five slots (primary, secondary, accent, subtle, deep) are
// turned into the roles a screen needs: page, surface, text, links, lines, status. The dark set
// is derived from the same five colours, and every ratio is recomputed from whichever set is shown.
import { contrast, floorRatio, luminance, mix, onColour, ratioText } from '../contrast.js'

const INK = '#0F0F10'
const HEX = /^#[0-9a-fA-F]{6}$/

// Status colours are tuned per theme so they keep 4.5:1 on the scene's page colour.
export const STATUS = {
  light: { ok: '#2A6F2E', warn: '#7A4900', err: '#B3261E' },
  dark: { ok: '#6CCB79', warn: '#F0A33A', err: '#F2766B' },
}

/** The first five slots as #RRGGBB; a missing or malformed one is filled from the primary. */
export function slotColours(colours) {
  const list = (Array.isArray(colours) ? colours : []).map((c) => (typeof c === 'string' ? c.trim() : ''))
  const ok = (i) => (HEX.test(list[i] || '') ? list[i].toUpperCase() : null)
  const primary = ok(0) || '#4A4A4A'
  return {
    primary,
    secondary: ok(1) || mix(primary, '#808080', 0.5),
    accent: ok(2) || mix(primary, '#FFFFFF', 0.4),
    subtle: ok(3) || mix(primary, '#FFFFFF', 0.88),
    deep: ok(4) || mix(primary, '#000000', 0.6),
  }
}

/** Pulls a colour toward white (light theme) or black (dark theme) until it is light or dark enough
 *  to hold the status colours and the text at 4.5:1, whatever the palette's own subtle or deep is. */
function settle(c, dark) {
  let out = c
  for (let i = 0; i < 20 && (dark ? luminance(out) > 0.012 : luminance(out) < 0.9); i++) out = mix(out, dark ? '#000000' : '#FFFFFF', 0.25)
  return out
}

/** The roles for one theme. `p` is the five slots; `dark` picks the dark set. */
export function tokens(p, dark) {
  const t = dark ? {
    bg: settle(mix(p.deep, '#0B0C0E', 0.62), true),
    surface: settle(mix(p.deep, '#15161A', 0.5), true),
    text: '#F2F1EC',
    primary: mix(p.primary, '#FFFFFF', 0.3),
    accent: p.accent,
    deep: mix(p.deep, '#000000', 0.35),
    subtle: p.subtle,
    secondary: p.secondary,
    ...STATUS.dark,
  } : {
    bg: settle(mix(p.subtle, '#FFFFFF', 0.55), false),
    surface: '#FFFFFF',
    text: contrast(mix(p.deep, INK, 0.55), settle(mix(p.subtle, '#FFFFFF', 0.55), false)) >= 7 ? mix(p.deep, INK, 0.55) : INK,
    primary: p.primary,
    accent: p.accent,
    deep: p.deep,
    subtle: p.subtle,
    secondary: p.secondary,
    ...STATUS.light,
  }
  t['on-primary'] = onColour(t.primary)
  t['on-deep'] = onColour(t.deep, INK, '#F5F5F2')
  // Muted text keeps 4.5:1 on both the page and the surface: it eases back toward the text colour until it does.
  t.muted = mix(t.text, t.bg, 0.36)
  for (let r = 0.3; r >= 0 && Math.min(contrast(t.muted, t.bg), contrast(t.muted, t.surface)) < 4.5; r -= 0.06) t.muted = mix(t.text, t.bg, r)
  t.line = mix(t.text, t.bg, 0.86)
  t['line-strong'] = mix(t.text, t.bg, 0.62)
  t.tint = mix(t.subtle, t.bg, dark ? 0.82 : 0.35)
  t.ring = `${t.primary}55`
  t.link = contrast(t.primary, t.bg) >= 4.5 ? t.primary : t.text
  t['accent-ui'] = t.accent
  for (const k of ['ok', 'warn', 'err']) t[`${k}-bg`] = mix(t[k], t.bg, dark ? 0.82 : 0.88)
  return t
}

/** The roles as --p-* custom properties for a scene root. */
export function paintVars(t) {
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [`--p-${k}`, v]))
}

export const TEXT_NEEDS = 4.5
export const LARGE_TEXT_NEEDS = 3

/** The rows of the "Text on this background" chart: each colour as text on the page colour. */
export const CHART_ROWS = [
  ['Primary', 'primary'],
  ['Secondary', 'secondary'],
  ['Accent', 'accent'],
  ['Deep', 'deep'],
  ['Muted text', 'muted'],
]
export const CHART_MAX = 12

/** `dark` leaves Deep out: in the dark set Deep is the page colour, so it is never text on it. */
export function chartRows(t, { dark = false } = {}) {
  return CHART_ROWS.filter(([, key]) => !(dark && key === 'deep')).map(([name, key]) => {
    const ratio = contrast(t[key], t.bg)
    return { name, key, colour: t[key], ratio, text: ratioText(t[key], t.bg), passes: ratio >= TEXT_NEEDS }
  })
}

/** The brand colour that reads worst as text on the page colour, among the three that carry it. */
export function worstColour(t) {
  const [key, ratio] = ['primary', 'secondary', 'accent']
    .map((k) => [k, contrast(t[k], t.bg)])
    .sort((a, b) => a[1] - b[1])[0]
  const name = key[0].toUpperCase() + key.slice(1)
  return { key, name, ratio, text: `${floorRatio(ratio)}:1`, fails: ratio < TEXT_NEEDS }
}

/** The legend under the stage: the first five roles, ratios on the first three. */
export const LEGEND = [
  { key: 'primary', name: 'Primary', against: 'bg' },
  { key: 'secondary', name: 'Secondary', against: 'bg' },
  { key: 'accent', name: 'Accent', against: 'bg' },
  { key: 'subtle', name: 'Subtle' },
  { key: 'deep', name: 'Deep' },
]

export function legendEntries(t) {
  return LEGEND.map((r) => ({
    ...r,
    colour: t[r.key],
    ratio: r.against ? ratioText(t[r.key], t[r.against]) : null,
  }))
}
