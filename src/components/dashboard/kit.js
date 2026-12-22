// What the kit sheet draws, read off a saved project (or off the example kit).
//
// The sheet shows one project's four parts in the app's next-step order: Palette, Type scale, Font pair,
// Semantic colours. Each part is either set (its plate shows the real saved values) or unset (a one-line note and
// "Not set"). "Set" is projectDigest's own reading, so it agrees with the project page and the cap.
//
// The example kit (UI L4B's own) is drawn for a visitor with no project of their own: it
// goes through the same function, so the example and a real kit cannot look different by accident.

import { DEFAULT_DESIGN } from '../../data/designDefaults'
import { SEMANTIC_LABELS, SEMANTIC_ROLES, semanticShades } from '../../data/semanticPresets'
import { projectDigest, relativeTime } from '../../utils/userHome'
import { ratioName } from '../userhome/workspace'
import { BRAND, KIT_COLOURS, SAMPLE_PAGE, TYPE } from '../home/uil4bKit'

const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c)
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1)

// The luminance maths behind a hex label: ink or near-black, whichever reads better on that colour.
const lum = (hex) => {
  const n = parseInt(hex.slice(1, 7), 16)
  const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255)
}
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
/** The label colour (a CSS value) that reads best on `hex`. */
// The label ink depends on the swatch alone, never the theme: the page's --ink and --on-ink swap in
// the light theme, so a dark swatch would get dark ink there.
const DARK_INK = '#0B0C0E'
const LIGHT_INK = '#EFEEEA'
export function inkOn(hex) {
  if (!isHex(hex) || hex.length < 7) return 'var(--ink)'
  const l = lum(hex)
  return ratio(l, lum(DARK_INK)) >= ratio(l, lum(LIGHT_INK)) ? DARK_INK : LIGHT_INK
}

// The example: UI L4B's own kit. Not a person's work and never saved.
const EXAMPLE_COLOURS = KIT_COLOURS.map((c) => c.hex)
const EXAMPLE_DESIGN = {
  ...DEFAULT_DESIGN,
  palette: { ...DEFAULT_DESIGN.palette, base: EXAMPLE_COLOURS[0], colors: EXAMPLE_COLOURS },
  fonts: {
    heading: { family: TYPE.family, weight: TYPE.headingWeight, category: 'sans-serif' },
    body: { family: TYPE.family, weight: 400, category: 'sans-serif' },
  },
  typeScale: { ...DEFAULT_DESIGN.typeScale, base: 16, ratio: 1.333 },
  // A decision on a role, so the example reads as set rather than as the defaults.
  states: { ...DEFAULT_DESIGN.states, warning: 1 },
}
export const EXAMPLE_PROJECT = Object.freeze({ id: null, name: BRAND, design: EXAMPLE_DESIGN })
const EXAMPLE_SAMPLE = `${SAMPLE_PAGE.lead} Set in ${TYPE.family} 400.`

/** The four plates' data in the strip's order. */
function partsOf(project, name) {
  const d = project.design || {}
  const digest = projectDigest(project)
  const done = Object.fromEntries(digest.parts.map((p) => [p.id, p.done]))
  const tool = Object.fromEntries(digest.parts.map((p) => [p.id, p.tool]))

  const colours = digest.colors.filter(isHex)
  const paletteSet = !!done.palette && colours.length > 0
  const palette = {
    id: 'palette', name: 'Palette', set: paletteSet, tool: tool.palette, linkLabel: 'Open in Palette Builder',
    stops: colours.map((c) => ({ c: c.toUpperCase(), on: inkOn(c) })),
    meta: `${colours.length} ${colours.length === 1 ? 'colour' : 'colours'}`,
    note: 'Start with one colour. The other three parts build on it.',
  }

  const base = digest.scaleBase
  const r = digest.scaleRatio
  const lh = Number(d.typeScale?.lineHeight) || 1.5
  const steps = [3, 2, 1, 0].map((i) => Math.round(base * r ** i))
  const scale = {
    id: 'type-scale', name: 'Type scale', set: !!done['type-scale'], tool: tool['type-scale'], linkLabel: 'Open in Type Scale',
    label: ratioName(r) || `Ratio ${r}`,
    lines: steps.map((px) => ({ px, size: Math.min(px, 72), lh: px >= 32 ? Math.round(Math.min(px, 72) * 1.1) : Math.round(px * lh) })),
    meta: `${base} to `, mono: `${steps[0]}px`,
    note: `Pick a ratio and ${name}'s sizes run from body text to display.`,
  }

  const heading = d.fonts?.heading || {}
  const body = d.fonts?.body || {}
  const hFamily = digest.heading
  const bFamily = digest.body
  const hWeight = heading.weight ?? 700
  const bWeight = body.weight ?? 400
  const fonts = {
    id: 'fonts', name: 'Font pair', set: !!done.fonts, tool: tool.fonts, linkLabel: 'Open in Font Pair',
    heading: { family: hFamily, weight: hWeight }, body: { family: bFamily, weight: bWeight },
    meta: `${hFamily} over ${bFamily}`,
    hLabel: `Heading, ${hWeight}`, bLabel: `Body, ${bFamily} ${bWeight}`,
    sample: project === EXAMPLE_PROJECT ? EXAMPLE_SAMPLE : `Pack my box with five dozen liquor jugs, set in ${bFamily} ${bWeight}.`,
    note: 'No fonts paired yet.',
  }

  // The 500 step of each role: the colour the role is known by. Tints are not a part (they are derived).
  const shades = semanticShades(d.states)
  const roles = SEMANTIC_ROLES.map((role) => ({ role, label: SEMANTIC_LABELS[role], c: shades[role][5], on: inkOn(shades[role][5]) }))
  const semantic = {
    id: 'semantic', name: 'Semantic colours', set: !!done.semantic, tool: tool.semantic, linkLabel: 'Open in Semantic Colour',
    stops: roles,
    meta: `${roles.length} roles`,
    note: 'Set success, warning, error and info.',
  }
  return { palette, scale, fonts, semantic, digest }
}

/**
 * The sheet for a real project. `pill` is the one next step; with all four parts set the next move is the
 * contrast check.
 */
export function kitFromProject(project) {
  const name = project?.name || 'Untitled project'
  const { palette, scale, fonts, semantic, digest } = partsOf(project, name)
  const next = digest.next
  const when = relativeTime(project?.updatedAt || project?.createdAt)
  const pill = next
    ? { text: `Continue: ${lower(next.action)}`, href: next.tool, cls: '' }
    : { text: 'Continue: check the contrast', href: '/create/contrast', cls: '' }
  return {
    title: name,
    // The page's own heading face once the project has paired fonts; the page face until then.
    face: fonts.set ? fonts.heading : null,
    meta: `${digest.done} of ${digest.total} parts set.${when ? ` Edited ${when}.` : ''}`,
    region: `${name}, latest project`,
    pill,
    parts: [palette, scale, fonts, semantic],
  }
}

/** The example kit, with the words the signed-out visitor and the empty account each get. */
export function exampleKit(kind) {
  const { palette, scale, fonts, semantic } = partsOf(EXAMPLE_PROJECT, BRAND)
  const head = kind === 'empty'
    ? {
        title: 'Start your first brand kit', wrap: true, region: 'Start your first brand kit',
        meta: 'This one is an example: the UI L4B kit.',
      }
    : {
        title: 'Every kit has four parts', wrap: true, region: 'Example brand kit',
        meta: 'This one is an example: the UI L4B kit. No account needed to start.',
      }
  // Marked as an example, so no part reads as a step the visitor has done.
  return { ...head, example: true, face: null, pill: null, parts: [palette, scale, fonts, semantic] }
}
