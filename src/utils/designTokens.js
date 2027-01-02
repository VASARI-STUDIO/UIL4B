// Design tokens: a saved design → a CSS custom-properties file and a JSON file
// in the W3C Design Tokens Community Group format (DTCG, Format Module 2025.10).
//
// ONE TOKEN LIST, THREE SERIALISATIONS. designTokens() builds the list; the CSS
// and JSON writers (here) and the Tailwind writer (tailwindTheme.js) only format
// it. A token's CSS name is its JSON path joined with hyphens, with the `$root`
// segment dropped, so the files always carry the same names and the same values
// (tests/unit/token-export.test.js checks the round trip).
//
// WHAT IS IN IT, and where each value comes from:
//   color.<role>            the palette as saved (design.palette.colors), named
//                           by stable slot: primary, secondary, accent, subtle,
//                           deep, then alternative-1, -2 … — the same names the
//                           Palette Builder's Copy CSS uses, so they do not change
//                           when the colour system does
//   color.<role>.<step>     that colour's tint scale: the project's saved ramp
//                           (design.tints.scale) for the active colour while it
//                           is current, else `tintsFor`'s (projectTints.js)
//   color.tinted-neutral.<step>
//                           the near-neutral ends of the primary's page scale
//                           (systemRoles.js pageScale), where the page and text
//                           colours come from; only the steps a role uses, and
//                           only where no other token holds the value
//   color.<state>.<step>    semantic colours — success, warning, error, info —
//                           steps 50–900, resolved from design.states; color.<state>
//                           itself is the Base step (design.states.baseStep, 500 by default)
//   color.<state>.<use>     the states of each semantic colour, light and dark:
//                           hover, pressed, on (label ink on the fill), wash (14%
//                           over the page), text, border, focus, disabled and
//                           on-disabled (semanticRoleModel.js stateTokens)
//   color.<interface role>  background, surface, on-surface, on-surface.muted,
//                           border, primary.hover, on-primary, focus, disabled,
//                           on-disabled (systemRoles.js); an alias of the palette
//                           or semantic token with the same value when there is
//                           one, else a literal colour
//   font.*, type.ratio, line-height.*, letter-spacing.*
//                           families, weights, the type ladder, ratio, line
//                           heights and letter spacing
//   type.<step>             one typography composite per ladder step, aliasing the
//                           font, weight, size and line-height tokens (JSON only;
//                           the CSS has a .text-<step> class instead)
//   gradient.brand          the saved gradient, when its stops resolve to two
//                           distinct colours
//
// Token shape: { path, type, value, description?, alias?, refs?, extensions?,
// section? }. `value` is always the resolved value, so a writer with no use for
// references (Tailwind) reads it as is. `alias` is the path of the token an
// identical value comes from; `refs` maps a typography composite's members to the
// tokens they come from.
//
// Colours are lower-case hex. The interface roles and the primary colour also carry
// a dark-theme value (`dark: { value, alias? }`, from semanticModes.js). The
// writers leave it out unless asked with `modes: true`: the CSS then adds a dark
// block after :root, and the JSON records the value under the token's
// `$extensions['com.uil4b'].dark`.
//
// Pure functions over a plain design object — no React, no DOM.

import { exportRampOf, extraRamps } from './projectTints.js'
import { tintLabelsFor } from './tintLabels.js'
import { readBook } from './bookModel.js'
import { typeLadder } from './styleGuideExport.js'
import { SITE_ORIGIN } from './routeMeta.js'
import { paletteRole, kitPalette, kitSemantic, interfaceRoles, ROLE_TOKENS } from './systemRoles.js'
import { darkInterfaceRoles } from './semanticModes.js'
import { DEFAULT_DESIGN } from '../data/designDefaults.js'
import { semanticShades, readSemanticStates, SEMANTIC_ROLES, SEMANTIC_STEPS, SEMANTIC_LABELS } from '../data/semanticPresets.js'
import { stateTokens } from './semanticRoleModel.js'
import { gradientCss } from '../data/gradientGallery.js'

export const CREDIT = `Made with UI L4B: ${SITE_ORIGIN}`
export const HEADING_LINE_HEIGHT = 1.1

export { paletteRole }

// Not `neutral`: Tailwind has a palette of that name.
const PAGE_NEUTRAL = 'tinted-neutral'

/** A token path → its CSS custom property name. */
export function cssVarName(path) {
  return `--${path.filter((p) => p !== '$root').join('-')}`
}

const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback)
const lower = (hex) => String(hex).toLowerCase()
const round3 = (n) => Math.round(n * 1000) / 1000
const round4 = (n) => Math.round(n * 10000) / 10000

/** A size in px as rem against a 16px root, as the CSS and Tailwind files write it. */
export const remOf = (px) => `${Number((px / 16).toFixed(5))}rem`

/** A font stack: the family, then the generic fallback for its category. */
function fontStack(family, category) {
  if (category === 'serif') return [family, 'serif']
  if (category === 'monospace') return [family, 'monospace']
  if (category === 'handwriting') return [family, 'cursive']
  return [family, 'system-ui', 'sans-serif']
}

const ladderSlug = (name) => name.toLowerCase().replace(/\s+/g, '-')

/**
 * The complete token list, in file order.
 * Each token: { path: string[], type, value, ... } (see the note at the top).
 * `value` is kept in a neutral form (lower-case hex string, { value, unit },
 * number, string[], a composite object, or { stops, angle, type } for the
 * gradient); the writers format it.
 */
export function designTokens(design, { scope = 'system' } = {}) {
  const d = readBook(design)
  const tokens = []
  const add = (path, type, value, extra = {}) => tokens.push({ path, type, value, ...extra })

  // Palette, each colour followed by its tint scale.
  d.palette.forEach((hex, i) => {
    const role = paletteRole(i)
    add(['color', role, '$root'], 'color', lower(hex))
    const ramp = exportRampOf(design, hex)
    const steps = tintLabelsFor(ramp.length)
    ramp.forEach((stop, k) => add(['color', role, steps[k]], 'color', lower(stop)))
  })

  // Semantic colours.
  // Each role's plain name is its Base step (500 unless the page chose 400 or 600).
  const shades = semanticShades(design?.states)
  const baseAt = SEMANTIC_STEPS.indexOf(readSemanticStates(design?.states).baseStep)
  for (const role of SEMANTIC_ROLES) {
    add(['color', role, '$root'], 'color', lower(shades[role][baseAt]), { dark: { value: lower(shades[role][baseAt]) } })
    shades[role].forEach((hex, k) => add(['color', role, SEMANTIC_STEPS[k]], 'color', lower(hex)))
  }

  // Interface roles. Each takes the path of an identical palette, semantic or
  // tint token when there is one: palette colours first, then semantic, then tints.
  if (d.palette.length) {
    const palette = kitPalette(design)
    const roles = interfaceRoles(palette, kitSemantic(design))
    const darkRoles = darkInterfaceRoles(palette, design?.states)
    addPageNeutrals(tokens, palette, [...Object.values(roles), ...ROLE_TOKENS.map(([key]) => darkRoles[key]), darkRoles.primary])
    const named = tokens.filter((t) => t.type === 'color')
    const rank = (t) => (SEMANTIC_ROLES.includes(t.path[1]) ? 1 : t.path[t.path.length - 1] === '$root' ? 0 : 2)
    const source = new Map()
    for (const t of [...named].sort((a, b) => rank(a) - rank(b))) if (!source.has(t.value)) source.set(t.value, t.path)
    // A dark value points at the same kind of source as a light one, but never at
    // the token it belongs to (that would be a reference to itself).
    const darkOf = (hex, path) => {
      const value = lower(hex)
      const from = source.get(value)
      const same = from && from.length === path.length && from.every((seg, i) => seg === path[i])
      return { value, ...(from && !same ? { alias: from } : {}) }
    }
    for (const [key, rest] of ROLE_TOKENS) {
      const hex = lower(roles[key])
      const path = ['color', ...rest]
      add(path, 'color', hex, { section: 'Colour roles', ...(source.has(hex) ? { alias: source.get(hex) } : {}), dark: darkOf(darkRoles[key], path) })
    }
    // The primary colour is also the dark theme's action fill.
    const primary = tokens.find((t) => t.path.length === 3 && t.path[1] === 'primary' && t.path[2] === '$root')
    if (primary) primary.dark = darkOf(darkRoles.primary, primary.path)
  }

  // The states of each semantic colour, light and dark. They come after the interface
  // roles so those still point at the palette, ramp and tint tokens as before.
  addStateTokens(design, tokens)

  // Tints kept for colours outside the palette, last so no role points at them.
  for (const { from, scale: ramp } of extraRamps(design)) {
    const role = `tint-${from.slice(1).toLowerCase()}`
    add(['color', role, '$root'], 'color', lower(from))
    const steps = tintLabelsFor(ramp.length)
    ramp.forEach((stop, k) => add(['color', role, steps[k]], 'color', lower(stop)))
  }

  // Type.
  const fonts = design?.fonts || {}
  const stacks = { heading: fontStack(d.heading, fonts.heading?.category), body: fontStack(d.body, fonts.body?.category) }
  const weights = { heading: Math.round(num(d.headingWeight, 700)), body: Math.round(num(d.bodyWeight, 400)) }
  const lineHeights = { heading: HEADING_LINE_HEIGHT, body: d.lineHeight }
  const spacings = { heading: d.headingSpacing, body: d.bodySpacing }
  add(['font', 'heading'], 'fontFamily', stacks.heading)
  add(['font', 'body'], 'fontFamily', stacks.body)
  add(['font', 'weight', 'heading'], 'fontWeight', weights.heading)
  add(['font', 'weight', 'body'], 'fontWeight', weights.body)
  add(['font', 'size', 'base'], 'dimension', { value: d.baseSize, unit: 'px' })
  const ladder = typeLadder(d)
  for (const step of ladder) {
    add(['font', 'size', ladderSlug(step.name)], 'dimension', { value: step.px, unit: 'px' })
  }
  add(['type', 'ratio'], 'number', d.ratio)
  add(['line-height', 'body'], 'number', d.lineHeight)
  add(['line-height', 'heading'], 'number', HEADING_LINE_HEIGHT)
  const em = { description: 'Letter spacing in em.', extensions: { 'com.uil4b': { unit: 'em' } } }
  add(['letter-spacing', 'heading'], 'number', d.headingSpacing, em)
  add(['letter-spacing', 'body'], 'number', d.bodySpacing, em)

  // One text style per ladder step. The DTCG composite takes a letter spacing in
  // px, so the em values above are multiplied by the step's size.
  for (const step of ladder) {
    const slug = ladderSlug(step.name)
    const kind = step.exp >= 1 ? 'heading' : 'body'
    add(['type', slug], 'typography', {
      fontFamily: stacks[kind],
      fontSize: { value: step.px, unit: 'px' },
      fontWeight: weights[kind],
      letterSpacing: { value: round3(spacings[kind] * step.px) || 0, unit: 'px' },
      lineHeight: lineHeights[kind],
    }, {
      refs: {
        fontFamily: ['font', kind],
        fontSize: ['font', 'size', slug],
        fontWeight: ['font', 'weight', kind],
        lineHeight: ['line-height', kind],
      },
      letterSpacingRef: ['letter-spacing', kind],
    })
  }

  // Gradient.
  if (d.gradient) {
    add(['gradient', 'brand'], 'gradient', {
      stops: d.gradient.stops.map((s) => ({ color: lower(s.color), position: s.position })),
      angle: d.gradient.angle,
      ...(d.gradient.type === 'Mesh' ? { mesh: d.gradient.mesh, space: d.gradient.space } : {}),
      ...(d.gradient.centre ? { centre: d.gradient.centre } : {}),
      type: ['Linear', 'Radial', 'Conic', 'Mesh'].includes(d.gradient.type) ? d.gradient.type : 'Linear',
    })
  }
  return scope === 'semantic' ? semanticOnly(tokens) : tokens
}

/**
 * Adds color.tinted-neutral.<step> for each step of the primary's page scale that
 * a role uses and no other colour token holds, so the roles can point at it.
 * White and black are left out: they are not tinted.
 */
function addPageNeutrals(tokens, palette, used) {
  const have = new Set(tokens.filter((t) => t.type === 'color').map((t) => t.value))
  const wanted = new Set(used.map(lower).filter((hex) => !have.has(hex) && hex !== '#ffffff' && hex !== '#000000'))
  const scale = palette.find((p) => p.id === 'pine').pageScale
  for (const [step, hex] of Object.entries(scale).sort(([a], [b]) => a - b)) {
    const value = lower(hex)
    if (!wanted.delete(value)) continue
    tokens.push({ path: ['color', PAGE_NEUTRAL, step], type: 'color', value })
  }
}

// What each state token reads from stateTokens(), in file order.
const STATE_USES = Object.freeze([
  ['hover', (s) => s.hover.fill],
  ['pressed', (s) => s.pressed.fill],
  ['on', (s) => s.rest.ink],
  ['wash', (s) => s.wash],
  ['text', (s) => s.text],
  ['border', (s) => s.border],
  ['focus', (s) => s.focus.ring],
  ['disabled', (s) => s.disabled.fill],
  ['on-disabled', (s) => s.disabled.ink],
])

/** Adds color.<role>.hover to .on-disabled, each with its dark value. A value that is a step of the role's own ramp points at it. */
function addStateTokens(design, tokens) {
  const light = stateTokens(design, 'light')
  const dark = stateTokens(design, 'dark')
  for (const role of SEMANTIC_ROLES) {
    if (!light[role] || !dark[role]) continue
    const steps = new Map()
    for (const t of tokens) {
      if (t.type === 'color' && t.path[1] === role && t.path.length === 3 && SEMANTIC_STEPS.includes(t.path[2]) && !steps.has(t.value)) steps.set(t.value, t.path)
    }
    const side = (hex) => {
      const value = lower(hex)
      return { value, ...(steps.has(value) ? { alias: steps.get(value) } : {}) }
    }
    for (const [use, read] of STATE_USES) {
      const l = side(read(light[role]))
      tokens.push({ path: ['color', role, use], type: 'color', value: l.value, section: 'Semantic states', ...(l.alias ? { alias: l.alias } : {}), dark: side(read(dark[role])) })
    }
  }
}

/**
 * The semantic colours only, for a file about the screen's states rather than the whole
 * system: the four roles' ramps, their Base colours and their state tokens (color.success
 * to color.info). The interface roles (background, surface, border, focus, and the primary
 * action's hover and ink) belong to the whole system, where the palette's own `primary`
 * is in the file too. A kept token that pointed at a dropped one is written as its value.
 */
function semanticOnly(tokens) {
  const keep = (t) => t.type === 'color' && SEMANTIC_ROLES.includes(t.path[1])
  const kept = tokens.filter(keep)
  const have = new Set(kept.map((t) => t.path.join('.')))
  const live = (alias) => alias && have.has(alias.join('.'))
  return kept.map((t) => {
    const out = { ...t }
    if (t.alias && !live(t.alias)) delete out.alias
    if (t.dark?.alias && !live(t.dark.alias)) out.dark = { value: t.dark.value }
    return out
  })
}

/* ── CSS ──────────────────────────────────────────────────────────────────── */

const isFontSize = (t) => t.type === 'dimension' && t.path[0] === 'font' && t.path[1] === 'size'

/** A token's CSS value, and the note that follows it in a comment (or ''). */
function cssValue(token) {
  const v = token.value
  if (token.alias) return { value: `var(${cssVarName(token.alias)})`, note: '' }
  switch (token.type) {
    case 'color': return { value: v, note: '' }
    case 'dimension':
      return isFontSize(token) ? { value: remOf(v.value), note: `${v.value}px` } : { value: `${v.value}${v.unit}`, note: '' }
    case 'fontFamily': return { value: v.map((f, i) => (i === 0 ? `"${String(f).replace(/["\\]/g, '')}"` : f)).join(', '), note: '' }
    case 'gradient': return { value: gradientCss(v.type, v.angle, v.stops, v.mesh, v.space, v.centre).replace(/#[0-9A-F]{6}(?:[0-9A-F]{2})?/g, lower), note: '' }
    case 'duration': return { value: `${v.value}${v.unit}`, note: '' }
    case 'cubicBezier': return { value: `cubic-bezier(${v.join(', ')})`, note: '' }
    default:
      return { value: token.path[0] === 'letter-spacing' ? `${v}em` : String(v), note: '' }
  }
}

// Text placed inside a CSS comment must not be able to close it.
const commentSafe = (s) => String(s ?? '').replace(/\*\//g, '* /').replace(/[\r\n]+/g, ' ')

const SECTION = {
  color: 'Colour',
  font: 'Type',
  type: null,
  'line-height': null,
  'letter-spacing': null,
  gradient: 'Gradient',
  space: 'Space',
  radius: 'Radius',
  duration: 'Motion',
  ease: null,
}

/** The dark theme: one rule that redeclares each token that has a dark value. */
function darkRule(tokens) {
  const body = tokens.filter((t) => t.dark).map((t) => {
    const value = t.dark.alias ? `var(${cssVarName(t.dark.alias)})` : t.dark.value
    return `  ${cssVarName(t.path)}: ${value};`
  })
  if (!body.length) return []
  return ['', '/* Dark theme: add class="dark" or data-theme="dark" to a parent element */', '.dark,', '[data-theme="dark"] {', ...body, '}']
}

/** The .text-<step> classes: each text style, built from the variables above. */
function textStyleRules(tokens) {
  const rules = tokens.filter((t) => t.type === 'typography').map((t) => {
    const name = t.path[t.path.length - 1]
    const r = t.refs
    return [
      `.text-${name} {`,
      `  font-family: var(${cssVarName(r.fontFamily)});`,
      `  font-size: var(${cssVarName(r.fontSize)});`,
      `  font-weight: var(${cssVarName(r.fontWeight)});`,
      `  line-height: var(${cssVarName(r.lineHeight)});`,
      `  letter-spacing: var(${cssVarName(t.letterSpacingRef)});`,
      '}',
    ].join('\n')
  })
  return rules.length ? ['', '/* Text styles, built from the variables above */', rules.join('\n\n')] : []
}

/**
 * The tokens as a stylesheet of custom properties on :root, then a .text-<step>
 * class per text style.
 * `watermark` adds the free-tier credit as the file's last line.
 * `extra` appends caller-built tokens of the same shape after the design's own
 * (the UI kit adds its spacing, radii and motion this way); a token may carry
 * `section` to head its group in the stylesheet.
 * `scope` 'semantic' keeps the four semantic roles' colours only (semanticOnly).
 * `modes` adds a `.dark, [data-theme="dark"]` rule after :root with the dark value
 * of every token that has one.
 */
// The calendar date where the file is made, not UTC (a morning export in Australia is not yesterday).
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function buildTokensCss(design, { projectName = 'Design System', watermark = true, date = new Date(), extra = [], modes = false, scope = 'system' } = {}) {
  const tokens = [...designTokens(design, { scope }), ...extra]
  const semantic = SEMANTIC_ROLES.map((r) => (r === 'info' ? `info (${SEMANTIC_LABELS[r]})` : r)).join(', ')
  const header = [
    '/*',
    ` * ${commentSafe(projectName)}: design tokens`,
    ` * Generated ${localDate(date)}.`,
    ' *',
    ...(scope === 'semantic' ? [
    ' * Naming',
    ' *   --color-<state>-<step>       semantic colour, steps 50–900; states:',
    ` *                                ${semantic}`,
    ' *                                (e.g. --color-success-500)'
    ] : [
    ' * Naming',
    ' *   --color-<role>               palette colour; roles: primary, secondary,',
    ' *                                accent, subtle, deep, alternative-<n>',
    ' *   --color-<role>-<step>        its tint scale, steps 50–950',
    ...(tokens.some((t) => t.path[1] === PAGE_NEUTRAL) ? [
    ' *   --color-tinted-neutral-<step>',
    ' *                                near-neutral tints of primary, for the page and text',
    ] : []),
    ' *   --color-<state>-<step>       semantic colour, steps 50–900; states:',
    ` *                                ${semantic}`,
    ' *                                (e.g. --color-success-500)',
    ' *   --color-background, --color-surface, --color-on-surface,',
    ' *   --color-on-surface-muted, --color-border, --color-primary-hover,',
    ' *   --color-on-primary, --color-focus, --color-disabled, --color-on-disabled',
    ' *                                interface roles; "on-" is the ink that reads on',
    ' *                                the colour. A role that matches a palette, tint or',
    ' *                                semantic colour points to it with var().',
    ' *   --font-heading, --font-body  font stacks',
    ' *   --font-weight-heading, --font-weight-body',
    ' *   --font-size-base, --font-size-<step>  type scale in rem (16px root), with',
    ' *                                the px value beside it; steps: display,',
    ' *                                heading-1, heading-2, heading-3, lead, body,',
    ' *                                small, caption',
    ' *   --type-ratio, --line-height-body, --line-height-heading',
    ' *   --letter-spacing-heading, --letter-spacing-body  (em)',
    ' *   --gradient-brand',
    ' *   .text-<step>                 a text style: family, size, weight, line height',
    ' *                                and letter spacing from the variables above'
    ]),
    ' *',
    ' * Colours are lower-case hex. The same tokens are in the JSON (DTCG) export: each',
    ' * name here is the JSON token path joined with hyphens.',
    ' */',
  ]
  const lines = [...header, ':root {']
  let section = null
  for (const t of tokens) {
    if (t.type === 'typography') continue
    const title = t.section || SECTION[t.path[0]]
    if (title && title !== section) {
      if (section) lines.push('')
      lines.push(`  /* ${title} */`)
      section = title
    }
    const { value, note } = cssValue(t)
    lines.push(`  ${cssVarName(t.path)}: ${value};${note ? ` /* ${note} */` : ''}`)
  }
  lines.push('}')
  if (modes) lines.push(...darkRule(tokens))
  lines.push(...textStyleRules(tokens))
  if (watermark) lines.push('', `/* ${CREDIT} */`)
  return `${lines.join('\n')}\n`
}

/* ── JSON (DTCG) ──────────────────────────────────────────────────────────── */

export function dtcgColor(hex) {
  const h = lower(hex)
  return {
    colorSpace: 'srgb',
    components: [1, 3, 5].map((i) => round4(parseInt(h.slice(i, i + 2), 16) / 255)),
    hex: h,
  }
}

/** A token path → a DTCG reference: {color.primary.600}. */
const dtcgRef = (path) => `{${path.filter((p) => p !== '$root').join('.')}}`

function dtcgToken(token, modes = false) {
  const v = token.value
  let value
  const out = { $type: token.type }
  const extensions = { ...(token.extensions || {}) }
  if (token.alias) value = dtcgRef(token.alias)
  else {
    switch (token.type) {
      case 'color': value = dtcgColor(v); break
      case 'gradient':
        value = v.stops.map((s) => ({ color: dtcgColor(s.color), position: round4(s.position / 100) }))
        extensions['com.uil4b'] = { ...(extensions['com.uil4b'] || {}), type: v.type, angle: v.angle, ...(v.type === 'Mesh' ? { mesh: v.mesh, space: v.space } : {}) }
        break
      case 'typography':
        value = { ...v }
        for (const [member, path] of Object.entries(token.refs)) value[member] = dtcgRef(path)
        break
      default: value = v
    }
  }
  out.$value = value
  if (modes && token.dark) {
    const dark = token.dark.alias ? dtcgRef(token.dark.alias) : dtcgColor(token.dark.value)
    extensions['com.uil4b'] = { ...(extensions['com.uil4b'] || {}), dark }
  }
  if (token.description) out.$description = token.description
  if (Object.keys(extensions).length) out.$extensions = extensions
  return out
}

/**
 * The tokens as a DTCG JSON document (a string, two-space indented).
 * `watermark` puts the free-tier credit in the root description.
 * `extra` appends caller-built tokens, as in buildTokensCss.
 * `extensions`, when given, becomes the root group's DTCG `$extensions` object.
 * `modes` writes each token's dark value under `$extensions['com.uil4b'].dark`, in
 * the same form as `$value` (a reference when the dark colour is another token).
 */
export function buildTokensJson(design, { projectName = 'Design System', watermark = true, extra = [], extensions = null, modes = false, scope = 'system' } = {}) {
  const doc = {
    $description: `${String(projectName ?? '')}: design tokens.${watermark ? ` ${CREDIT}` : ''}`,
  }
  if (extensions && typeof extensions === 'object') doc.$extensions = extensions
  for (const t of [...designTokens(design, { scope }), ...extra]) {
    let node = doc
    t.path.slice(0, -1).forEach((seg) => {
      if (!node[seg]) node[seg] = {}
      node = node[seg]
    })
    node[t.path[t.path.length - 1]] = dtcgToken(t, modes)
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}
