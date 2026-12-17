// The roles the Palette Builder's preview paints, derived from the palette the
// user is about to export.
//
// derivePreviewRoles (colors.js) picks its primary and accent by chroma, so a
// palette whose PRIMARY slot is a deep navy still got its orange SUBTLE slot on
// every button. The CSS export writes the five slots by position, so this
// module paints the same five by position and then adds a neutral ramp and
// success, warning, error and info colours, all derived from the palette's own
// hue and lightness band. paletteCss() writes those derived roles into
// the CSS export too, for light and dark.
//
// Pure and DOM-free. Never throws: junk input falls back to the engine's brand
// blue the same way derivePreviewRoles does.
import {
  contrastRatio, derivePreviewRoles, hexToOklch, inkOnGrounds, inkOnSolid,
  mixHex, pvInkFromFill, pvWorstOn,
} from './colors.js'

// The five slots the CSS export writes, in order (PaletteBuilder's ROLES).
export const BRAND_ROLES = ['primary', 'secondary', 'accent', 'subtle', 'deep']
export const SEMANTIC_ROLES = ['success', 'warning', 'error', 'info']

// OKLCH hues the four semantic colours start from.
const SEMANTIC_HUE = { success: 150, warning: 75, error: 27, info: 250 }
// An error closer than this to the primary hue is moved so a red brand and an
// error state stay tellable apart.
const ERROR_MIN_HUE_GAP = 20

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

function hueGap(a, b) {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

// OKLCH (L 0..1, C, H degrees) to #rrggbb. A colour outside sRGB loses chroma
// until it fits, so lightness and hue (the two things a role is chosen by)
// survive.
function oklchToLinear(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180)
  const b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

export function oklchToHex(L, C, H) {
  const fits = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005)
  let c = Math.max(0, C)
  if (!fits(oklchToLinear(L, c, H))) {
    let lo = 0
    let hi = c
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2
      if (fits(oklchToLinear(L, mid, H))) lo = mid
      else hi = mid
    }
    c = lo
  }
  const enc = (v) => {
    const x = clamp(v, 0, 1)
    const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055
    return Math.round(clamp(g, 0, 1) * 255).toString(16).padStart(2, '0')
  }
  return '#' + oklchToLinear(L, c, H).map(enc).join('')
}

// Walk lightness from `start` in steps of `step` until `hex(L)` clears
// `target` on every ground. Falls back to the shared pole walk, so the result
// always clears.
function walkInk(make, start, step, grounds, target) {
  let L = start
  for (let i = 0; i < 90; i++) {
    const hex = make(L)
    if (pvWorstOn(hex, grounds) >= target) return hex
    L += step
    if (L < 0.02 || L > 0.99) break
  }
  return inkOnGrounds(grounds, target)
}

function neutralRamp(mode, hue, chroma) {
  const t = mode === 'dark'
    ? { canvas: 0.17, surface: 0.215, raised: 0.26, border: 0.31, strong: 0.4 }
    : { canvas: 0.972, surface: 0.995, raised: 0.952, border: 0.905, strong: 0.8 }
  const ok = (L) => oklchToHex(L, chroma, hue)
  const canvas = ok(t.canvas)
  const surface = ok(t.surface)
  const raised = ok(t.raised)
  const grounds = [canvas, surface, raised]
  const dir = mode === 'dark' ? 0.01 : -0.01
  const text = walkInk(ok, mode === 'dark' ? 0.94 : 0.24, dir, grounds, 7)
  const muted = walkInk(ok, mode === 'dark' ? 0.74 : 0.5, dir, grounds, 4.5)
  return {
    canvas, surface, raised, grounds, text, muted,
    border: ok(t.border),
    borderStrong: ok(t.strong),
    disabled: ok(mode === 'dark' ? 0.46 : 0.72),
  }
}

function semanticRole(role, mode, primaryL, primaryC, primaryHue, neutrals) {
  let hue = SEMANTIC_HUE[role]
  let shifted = false
  if (role === 'error' && hueGap(primaryHue, hue) < ERROR_MIN_HUE_GAP) {
    // Toward magenta: lower hue, past the minimum gap from the primary by
    // enough that rounding to an 8-bit hex cannot pull the painted gap under it.
    hue = (primaryHue - (ERROR_MIN_HUE_GAP + 4) + 360) % 360
    shifted = true
  }
  const L0 = clamp(primaryL, 0.5, 0.72)
  const C = clamp(primaryC, 0.09, 0.16)
  const make = (L) => oklchToHex(L, C, hue)
  const dir = mode === 'dark' ? 0.01 : -0.01
  // The fill is a UI colour (dot, bar, border, icon): 3:1 on the surface.
  const fill = walkInk(make, L0, dir, [neutrals.surface], 3)
  const tint = mixHex(neutrals.surface, fill, 0.12)
  // The ink is text on the tint, the surface and the raised ground: 4.5:1.
  const inkGrounds = [neutrals.canvas, neutrals.surface, neutrals.raised, tint]
  const ink = walkInk(make, L0, dir, inkGrounds, 4.5)
  return { fill, ink, tint, hue, shifted }
}

/**
 * @param {string[]} colors the palette, in slot order
 * @param {{mode?: 'light'|'dark', harmony?: string}} opts
 */
export function derivePaletteRoles(colors, opts = {}) {
  const mode = opts.mode === 'dark' ? 'dark' : 'light'
  const palette = (Array.isArray(colors) ? colors : [])
    .filter((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))
  const empty = palette.length === 0
  const base = derivePreviewRoles(palette, { mode })

  // Brand roles by slot, as the export writes them. Under three slots there is
  // no slot order to honour, so the engine's chroma pick stands in.
  const hasSlots = palette.length >= 3
  const primary = hasSlots ? palette[0] : base.primary
  const secondary = hasSlots ? palette[1] : base.accent
  const accent = hasSlots ? palette[2] : base.accent
  const subtle = palette.length > 3 ? palette[3] : primary
  const deep = palette.length > 4 ? palette[4] : primary
  // Slots the export does not write for this palette; the legend names them.
  const unset = empty ? [] : BRAND_ROLES.slice(palette.length)

  const [pL, pC, pHue] = hexToOklch(primary)
  // A grey primary has no hue to lend, so its neutrals stay grey rather than
  // taking a cast from hue 0.
  const neutrals = neutralRamp(mode, pHue, pC === 0 ? 0 : clamp(pC * 0.1, 0.008, 0.02))
  const grounds = neutrals.grounds

  const semantics = {}
  for (const role of SEMANTIC_ROLES) {
    semantics[role] = semanticRole(role, mode, pL / 100, pC, pHue, neutrals)
  }

  const fails = []
  for (const role of ['primary', 'secondary', 'accent']) {
    const fill = { primary, secondary, accent }[role]
    const ratio = contrastRatio(fill, neutrals.surface)
    if (ratio < 3) fails.push({ role, ratio: Math.floor(ratio * 10) / 10, floor: 3, on: 'surface' })
  }

  return {
    mode,
    empty,
    lowChroma: base.lowChroma,
    canvas: neutrals.canvas,
    surface: neutrals.surface,
    raised: neutrals.raised,
    border: neutrals.border,
    borderStrong: neutrals.borderStrong,
    text: neutrals.text,
    muted: neutrals.muted,
    disabled: neutrals.disabled,
    primary, secondary, accent, subtle, deep,
    onPrimary: inkOnSolid(primary),
    onSecondary: inkOnSolid(secondary),
    onAccent: inkOnSolid(accent),
    onSubtle: inkOnSolid(subtle),
    onDeep: inkOnSolid(deep),
    primaryInk: pvInkFromFill(primary, grounds),
    accentInk: pvInkFromFill(accent, grounds),
    primaryBorder: contrastRatio(primary, neutrals.surface) < 3
      ? mixHex(primary, neutrals.text, 0.35) : 'transparent',
    success: semantics.success,
    warning: semantics.warning,
    error: semantics.error,
    info: semantics.info,
    errorShifted: semantics.error.shifted,
    unset,
    fails,
    inkGrounds: grounds,
  }
}

// The roles as the --pv-* custom properties the scenes read. One map, so the
// component that sets them and the test that checks the stylesheet against
// them cannot disagree.
export function pvVars(r) {
  return {
    '--pv-canvas': r.canvas,
    '--pv-surface': r.surface,
    '--pv-raised': r.raised,
    '--pv-border': r.border,
    '--pv-border-strong': r.borderStrong,
    '--pv-text': r.text,
    '--pv-muted': r.muted,
    '--pv-disabled': r.disabled,
    '--pv-primary': r.primary,
    '--pv-secondary': r.secondary,
    '--pv-accent': r.accent,
    '--pv-subtle': r.subtle,
    '--pv-deep': r.deep,
    '--pv-on-primary': r.onPrimary,
    '--pv-on-secondary': r.onSecondary,
    '--pv-on-accent': r.onAccent,
    '--pv-on-subtle': r.onSubtle,
    '--pv-on-deep': r.onDeep,
    '--pv-primary-ink': r.primaryInk,
    '--pv-accent-ink': r.accentInk,
    '--pv-pborder': r.primaryBorder,
    '--pv-success': r.success.fill,
    '--pv-success-ink': r.success.ink,
    '--pv-success-tint': r.success.tint,
    '--pv-warning': r.warning.fill,
    '--pv-warning-ink': r.warning.ink,
    '--pv-warning-tint': r.warning.tint,
    '--pv-error': r.error.fill,
    '--pv-error-ink': r.error.ink,
    '--pv-error-tint': r.error.tint,
    '--pv-info': r.info.fill,
    '--pv-info-ink': r.info.ink,
    '--pv-info-tint': r.info.tint,
  }
}

// ── Large brand fields ───────────────────────────────────────────────────────
// An example that spends the primary on a big area (water, a garment, a card)
// sets type and linework on that field, and the field can be any colour the
// user chose. These three helpers decide, per palette and mode, what reads on
// it. Pure, and every answer is a measured ratio, never an assumption.

// Type 24px and up, or 19px and up in bold, needs 3:1; everything else 4.5:1.
export const TEXT_FLOOR = 4.5
export const LARGE_TEXT_FLOOR = 3
// A field closer than this to the canvas gets an edge, or it melts into the page.
export const FIELD_EDGE_RATIO = 1.25

const isHex = (h) => typeof h === 'string' && /^#[0-9a-fA-F]{6}$/.test(h)

/**
 * The text colour for type set on a brand field.
 *
 * Tries, in order: the field's own on-ink; the neutral text or canvas,
 * whichever clears (the higher ratio wins if both do); then a pole walked
 * toward pure black or white by the smallest step that clears, which exists for
 * every colour.
 *
 * @param {string} fill the field, #rrggbb
 * @param {{on?: string, text?: string, canvas?: string}} inks candidates: the
 *   field's on-* ink, then the neutral text and canvas
 * @param {{large?: boolean, keep?: boolean}} opts large: the 3:1 floor instead of
 *   4.5:1; keep: return `inks.on` whatever its ratio (a pair under test)
 * @returns {{hex: string, ratio: number, step: 'on'|'neutral'|'pole'}}
 */
export function inkOnField(fill, inks = {}, opts = {}) {
  const floor = opts.large ? LARGE_TEXT_FLOOR : TEXT_FLOOR
  // No field to read against: the neutral text, or black, rather than a throw.
  if (!isHex(fill)) return { hex: isHex(inks.text) ? inks.text : '#000000', ratio: 1, step: 'pole' }
  // keep: the Contrast Checker's pair is under test, so its ink is never corrected.
  if (opts.keep && isHex(inks.on)) return { hex: inks.on, ratio: contrastRatio(inks.on, fill), step: 'on' }
  if (isHex(inks.on) && contrastRatio(inks.on, fill) >= floor) {
    return { hex: inks.on, ratio: contrastRatio(inks.on, fill), step: 'on' }
  }
  let best = null
  for (const h of [inks.text, inks.canvas]) {
    if (!isHex(h)) continue
    const ratio = contrastRatio(h, fill)
    if (ratio >= floor && (!best || ratio > best.ratio)) best = { hex: h, ratio, step: 'neutral' }
  }
  if (best) return best
  const hex = inkOnSolid(fill, floor)
  return { hex, ratio: contrastRatio(hex, fill), step: 'pole' }
}

/**
 * The edge colour for a big field: `edge` (the neutral border-strong) when the
 * field is within FIELD_EDGE_RATIO of the canvas, else 'transparent'.
 */
export function fieldEdge(fill, canvas, edge) {
  return contrastRatio(fill, canvas) < FIELD_EDGE_RATIO ? edge : 'transparent'
}

/**
 * A brand colour set as TEXT (a link, a price, one highlighted word). The user's
 * own hex when it clears the floor on every ground; otherwise the same colour
 * walked toward black or white by the smallest step that does, flagged so the
 * legend can say it was shown a step darker.
 *
 * @param {string} fill
 * @param {string[]} grounds every ground the text sits on
 * @param {{large?: boolean}} opts
 * @returns {{hex: string, adjusted: boolean, ratio: number}}
 */
export function brandAsText(fill, grounds, opts = {}) {
  const floor = opts.large ? LARGE_TEXT_FLOOR : TEXT_FLOOR
  const own = pvWorstOn(fill, grounds)
  if (own >= floor) return { hex: fill, adjusted: false, ratio: own }
  const hex = pvInkFromFill(fill, grounds, floor)
  return { hex, adjusted: true, ratio: pvWorstOn(hex, grounds) }
}

// ── The Contrast Checker's pair ──────────────────────────────────────────────
// The checker has two colours, not a palette, and its preview exists to prove
// the verdict. So the pair is never corrected: every text is the text colour on
// the background, and type on a field is the background on the text colour (the
// swapped pair, which has the same ratio). The brand slots become tints of the
// text colour so an example keeps its form in two colours.

// The outline a failing size class gets. Fixed, not derived from the pair.
export const PAIR_ERROR = '#c8260e'

/**
 * A roles object (the shape derivePaletteRoles returns, enough of it for
 * pvVars) built from a text and background pair. `pair: true` tells an example
 * to skip every correction and every semantic state.
 * @param {string} fg #rrggbb text colour
 * @param {string} bg #rrggbb background colour
 */
export function pairRoles(fg, bg) {
  const tint = (t) => mixHex(bg, fg, t)
  const sem = { fill: fg, ink: fg, tint: bg }
  return {
    pair: true,
    mode: contrastRatio(bg, '#ffffff') < contrastRatio(bg, '#000000') ? 'light' : 'dark',
    empty: false,
    lowChroma: false,
    canvas: bg,
    surface: bg,
    raised: tint(0.06),
    border: tint(0.18),
    borderStrong: tint(0.18),
    text: fg,
    muted: fg,
    disabled: fg,
    primary: fg,
    secondary: tint(0.7),
    accent: tint(0.45),
    subtle: tint(0.2),
    deep: fg,
    onPrimary: bg,
    onSecondary: bg,
    onAccent: bg,
    onSubtle: fg,
    onDeep: bg,
    primaryInk: fg,
    accentInk: fg,
    primaryBorder: 'transparent',
    success: sem,
    warning: sem,
    error: { ...sem, fill: PAIR_ERROR, ink: PAIR_ERROR },
    info: sem,
    errorShifted: false,
    unset: [],
    fails: [],
    inkGrounds: [bg],
  }
}

// The derived roles as CSS custom properties, in the export's naming. Light
// goes on :root beside the brand slots; dark goes in a prefers-color-scheme
// block. An empty palette derives nothing worth exporting, so it writes none.
const NEUTRAL_VARS = [
  ['canvas', 'canvas'], ['surface', 'surface'], ['surface-2', 'raised'],
  ['border', 'border'], ['border-strong', 'borderStrong'],
  ['text', 'text'], ['text-muted', 'muted'], ['text-disabled', 'disabled'],
]

export function derivedCssVars(colors, mode = 'light') {
  const r = derivePaletteRoles(colors, { mode })
  if (r.empty) return []
  const vars = NEUTRAL_VARS.map(([name, key]) => [`--color-${name}`, r[key]])
  for (const role of SEMANTIC_ROLES) {
    vars.push([`--color-${role}`, r[role].fill])
    vars.push([`--color-${role}-ink`, r[role].ink])
    vars.push([`--color-${role}-tint`, r[role].tint])
  }
  return vars
}

/**
 * The palette's CSS export: the slot lines the caller names, then the derived
 * neutrals and status colours for light on :root and for dark in a
 * prefers-color-scheme block.
 * @param {string[]} slotLines e.g. ['  --color-primary: #123456;']
 * @param {string[]} colors the palette, in slot order
 */
export function paletteCss(slotLines, colors) {
  const light = derivedCssVars(colors, 'light')
  if (!light.length) return [':root {', ...slotLines, '}'].join('\n')
  const dark = derivedCssVars(colors, 'dark')
  const body = (vars, pad) => vars.map(([k, v]) => `${pad}${k}: ${v};`).join('\n')
  return [
    ':root {',
    ...slotLines,
    '',
    '  /* Derived from your palette: neutrals and status colours */',
    body(light, '  '),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '  :root {',
    body(dark, '    '),
    '  }',
    '}',
  ].join('\n')
}

// ── Fills that touch ─────────────────────────────────────────────────────────
// Two fills that sit edge to edge (a can on its panel, a band on the page, one
// chart segment on the next) must not be the same family, or the front one
// melts into the one behind it. These helpers decide that and move the one
// behind. Pure; they never change a fill the user chose, only which neutral
// stands behind it.

// Two colours closer than this in OKLab, or under this contrast ratio, are one family.
export const SAME_FAMILY_DISTANCE = 0.10
export const SAME_FAMILY_RATIO = 1.25

function oklabOf(hex) {
  const [L, C, H] = hexToOklch(hex)
  const rad = (H * Math.PI) / 180
  return [L / 100, C * Math.cos(rad), C * Math.sin(rad)]
}

/** Euclidean distance between two #rrggbb colours in OKLab (0 identical; black to white is 1). */
export function oklabDistance(a, b) {
  const [l1, a1, b1] = oklabOf(a)
  const [l2, a2, b2] = oklabOf(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/**
 * True when two fills read as one: OKLab distance under 0.10, or contrast ratio under 1.25:1.
 * Junk (not #rrggbb) is never the same family as anything.
 *
 * @param {string} a #rrggbb
 * @param {string} b #rrggbb
 * @returns {boolean}
 */
export function sameFamily(a, b) {
  if (!isHex(a) || !isHex(b)) return false
  return oklabDistance(a, b) < SAME_FAMILY_DISTANCE || contrastRatio(a, b) < SAME_FAMILY_RATIO
}

/**
 * The secondary colour as a pale (light) or deep (dark) band: the field's hue at
 * L 0.95 (light) or 0.24 (dark), chroma capped at 0.04, so text on it keeps 7:1.
 *
 * @param {{secondary: string, mode?: 'light'|'dark'}} roles from derivePaletteRoles
 * @param {'light'|'dark'} [theme] defaults to roles.mode
 * @returns {string} #rrggbb
 */
export function fieldTint(roles, theme) {
  const dark = (theme || roles?.mode) === 'dark'
  const field = isHex(roles?.secondary) ? roles.secondary : roles?.canvas
  const [, C, H] = hexToOklch(isHex(field) ? field : '#808080')
  return oklchToHex(dark ? 0.24 : 0.95, Math.min(C, 0.04), H)
}

/**
 * Runs declared touching pairs through sameFamily. When a pair is one family the
 * fill behind moves to a neutral ground (surface, then raised, then canvas in
 * light; raised, then surface, then canvas in dark; the first that is not the
 * same family as the front one). The front fill is never changed.
 *
 * @param {{id?: string, back: string, front: string}[]} pairs
 * @param {{mode?: 'light'|'dark', surface: string, raised: string, canvas: string}} roles
 * @returns {{id?: string, back: string, front: string, moved: boolean, resolved: boolean}[]}
 *   `back` is the colour to paint; `moved` says it was replaced; `resolved` is false only
 *   when no neutral could be told apart from the front (the caller adds the 1px edge)
 */
export function separateFills(pairs, roles) {
  const grounds = roles?.mode === 'dark'
    ? [roles.raised, roles.surface, roles.canvas]
    : [roles?.surface, roles?.raised, roles?.canvas]
  return (Array.isArray(pairs) ? pairs : []).map((p) => {
    if (!sameFamily(p.back, p.front)) return { ...p, moved: false, resolved: true }
    const pick = grounds.find((g) => isHex(g) && !sameFamily(g, p.front))
    return pick
      ? { ...p, back: pick, moved: true, resolved: true }
      : { ...p, back: grounds.find(isHex) || p.back, moved: true, resolved: false }
  })
}

/**
 * The three can fills for the Halfday plate, front to back: can-1 = primary (centre, front),
 * can-2 = accent (left), can-3 = secondary (right). Each can's later fill is compared with the
 * cans before it; when it is the same family it takes the first of `extras[0]`, deep, subtle
 * that is not the same family as any can already placed. Each can's mark ink comes from inkOnField.
 *
 * @param {object} roles from derivePaletteRoles
 * @param {string[]} [extras] palette colours beyond the five slots (extras[0] is tried first)
 * @returns {{cans: {key: 'can-1'|'can-2'|'can-3', role: string, fill: string, ink: string, swapped: boolean}[],
 *   swaps: {key: string, from: string, to: string}[]}}
 */
export function canRoles(roles, extras = []) {
  const wanted = [['can-1', 'primary', roles.primary, roles.onPrimary], ['can-2', 'accent', roles.accent, roles.onAccent], ['can-3', 'secondary', roles.secondary, roles.onSecondary]]
  const spare = [Array.isArray(extras) ? extras[0] : null, roles.deep, roles.subtle].filter(isHex)
  const cans = []
  const swaps = []
  for (const [key, role, fill, on] of wanted) {
    let use = fill
    let ink = on
    let swapped = false
    if (cans.some((c) => sameFamily(c.fill, fill))) {
      const next = spare.find((h) => !cans.some((c) => sameFamily(c.fill, h)))
      if (next) { use = next; ink = undefined; swapped = true; swaps.push({ key, from: fill, to: next }) }
    }
    cans.push({
      key, role, fill: use, swapped,
      ink: inkOnField(use, { on: ink, text: roles.text, canvas: roles.canvas }).hex,
    })
  }
  return { cans, swaps }
}
