// One classifier for the icon library's style bands: classify(prefix, name)
// returns which of six styles an icon belongs to and, where a pack draws both,
// whether its corners are rounded or sharp.
//
// Each pack names its styles differently (a suffix on one prefix, a separate
// prefix, or a naming flip such as mdi's bare name being the filled glyph), so
// the table below is per pack. Rules run on the end of the name and the first
// match wins. Packs the table has not seen fall back to the shared suffix rules.
//
// Rules were read from the snapshots in public/iconify/collections and, for the
// ones marked "rendered", from the SVG the service serves for a sample glyph
// (fill versus stroke, stroke width). Rows marked "assumed" follow the pack's
// own naming and were not rendered.
import { COLORED_PACKS } from './iconEditable.js'

/** The six styles in band order. */
export const STYLE_IDS = Object.freeze(['line', 'filled', 'bold', 'duotone', 'thin', 'colour'])

export const STYLE_LABELS = Object.freeze({
  line: 'Line',
  filled: 'Filled',
  bold: 'Bold',
  duotone: 'Duotone',
  thin: 'Thin',
  colour: 'Colour',
})

// Colour art outside COLORED_PACKS: Logo.dev company logos are fetched as images.
const EXTRA_COLOUR_PACKS = new Set(['logodev'])

// A pack is a base style plus ordered [suffix, style] rules.
const pack = (base, ...rules) => Object.freeze({ base, rules })

const FILL = /-(?:fill|filled|solid)$/
const DUOTONE = /-(?:duotone|duo|twotone)$/

// Shared rules for any pack not listed below.
const GENERIC = pack(
  'line',
  [DUOTONE, 'duotone'],
  [/-bold$/, 'bold'],
  [/-(?:thin|light|hairline)$/, 'thin'],
  [FILL, 'filled'],
  [/-(?:outline|line)$/, 'line'],
)

const PACKS = {
  // One weight drawn: the bare name is the line glyph.
  lucide: pack('line'),
  hugeicons: pack('line'),
  'icon-park-outline': pack('line'),
  // The prefix is the style, so a name ending in a style word (a concept such as "bold") is not read as one.
  'icon-park-solid': pack('filled'),
  'icon-park-twotone': pack('duotone'),
  'fa6-solid': pack('filled'),
  bxs: pack('filled'),
  // Silhouette marks in one colour (colour is only for packs drawn in their own colours).
  'simple-icons': pack('filled'),

  // Rendered: -bold is a heavier stroke, -thin and -light are lighter strokes; Light counts as Thin.
  ph: pack('line', [/-(?:thin|light)$/, 'thin'], [/-bold$/, 'bold'], [/-fill$/, 'filled'], [DUOTONE, 'duotone']),
  iconamoon: pack('line', [/-(?:thin|light)$/, 'thin'], [/-bold$/, 'bold'], [/-fill$/, 'filled'], [DUOTONE, 'duotone']),
  // Assumed: -light is the pack's lighter stroke.
  stash: pack('line', [/-light$/, 'thin'], [/-solid$/, 'filled'], [DUOTONE, 'duotone']),
  // Rendered: the bare glyph is a 2px stroke, -light a 1px stroke, -fill solid. Duotone has four endings.
  'lets-icons': pack(
    'line',
    [/-(?:duotone(?:-line|-fill)?|fill-duotone)$/, 'duotone'],
    [/-fill$/, 'filled'],
    [/-light$/, 'thin'],
  ),
  // Rendered: the bare glyph is a stroke and -bold a thicker one. -outline is a stroke over a 25% tint,
  // so it is read as Duotone alongside -duo (assumed for -duo, which renders as a stroke glyph too).
  glyphs: pack('line', [/-bold$/, 'bold'], [/-(?:duo|outline)$/, 'duotone']),

  // One filled twin of the bare line glyph.
  tabler: pack('line', [/-filled$/, 'filled']),
  // -16-solid and -20-solid are size variants of the filled glyph, still filled.
  heroicons: pack('line', [/-solid$/, 'filled']),
  iconoir: pack('line', [/-solid$/, 'filled']),
  mynaui: pack('line', [/-solid$/, 'filled']),
  // -sharp is the square-cornered alternate of the bare glyph (corners are read separately).
  pixelarticons: pack('line', [/-solid$/, 'filled']),
  bi: pack('line', [/-fill$/, 'filled']),
  mage: pack('line', [/-fill$/, 'filled']),
  'akar-icons': pack('line', [/-fill$/, 'filled']),
  'gravity-ui': pack('line', [/-fill$/, 'filled']),
  // mingcute names every glyph -line or -fill.
  mingcute: pack('line', [/-fill$/, 'filled']),
  'ant-design': pack('line', [/-filled$/, 'filled'], [/-twotone$/, 'duotone']),
  tdesign: pack('line', [/-filled$/, 'filled']),
  'radix-icons': pack('line', [/-filled$/, 'filled']),
  // Rendered: -filled is a solid glyph; -filled-alt is the same idea with a cut-out.
  carbon: pack('line', [/-(?:filled|filled-alt|solid|fill)$/, 'filled']),
  // Fluent repeats every glyph at several sizes; -light is a lighter weight drawn at 32px only.
  fluent: pack('line', [/-\d+-filled$/, 'filled'], [/-\d+-light$/, 'thin']),

  // Naming flips: the bare name is the filled glyph and the outline carries the suffix.
  mdi: pack('filled', [/-outline$/, 'line']),
  majesticons: pack('filled', [/-line$/, 'line']),
  // Rendered: bare and -sharp are filled glyphs; -outline is the line one. Ionicons logo-* are filled marks.
  ion: pack('filled', [/-outline$/, 'line']),
  // Rendered: bare is filled, -outline is the line one; corners come from -rounded and -sharp.
  'material-symbols': pack('filled', [/-outline(?:-(?:rounded|sharp))?$/, 'line']),
  // Rendered: -bold is a solid fill (not a heavy stroke), so it is Filled; -linear and -broken are strokes.
  solar: pack(
    'line',
    [/-(?:bold|line)-duotone$/, 'duotone'],
    [/-bold$/, 'filled'],
    [/-(?:linear|outline|broken)$/, 'line'],
  ),

  // Animated sets (a separate scope from the interface packs). Assumed: names are line unless suffixed.
  'line-md': pack('line', [/-filled$/, 'filled'], [/-twotone$/, 'duotone']),
  'svg-spinners': pack('line'),
}

// Packs that draw rounded and sharp twins; the capture says which. ion and pixelarticons only mark -sharp.
const CORNERS = {
  'material-symbols': /-(rounded|sharp)$/,
  ion: /-(sharp)$/,
  pixelarticons: /-(sharp)$/,
}

const warned = new Set()
const inDev = () => typeof import.meta !== 'undefined' && !!import.meta.env?.DEV

const isColour = (prefix) => COLORED_PACKS.has(prefix) || EXTRA_COLOUR_PACKS.has(prefix)

/** True when the pack has its own rules (or is a whole colour set), not just the shared fallback. */
export function isKnownPack(prefix) {
  return isColour(prefix) || Object.hasOwn(PACKS, prefix)
}

/**
 * { style, corners } for one icon. `style` is one of STYLE_IDS; `corners` is 'rounded',
 * 'sharp' or null (the pack does not mark corners, or this glyph is unmarked).
 */
export function classify(prefix, name) {
  if (typeof prefix !== 'string' || typeof name !== 'string') return { style: 'line', corners: null }
  if (isColour(prefix)) return { style: 'colour', corners: null }

  const rules = Object.hasOwn(PACKS, prefix) ? PACKS[prefix] : GENERIC
  if (rules === GENERIC && inDev() && !warned.has(prefix)) {
    warned.add(prefix)
    console.warn(`iconStyleMap: no rules for pack "${prefix}", using the shared suffix rules`)
  }

  let style = rules.base
  for (const [suffix, ruleStyle] of rules.rules) {
    if (suffix.test(name)) {
      style = ruleStyle
      break
    }
  }

  const corner = CORNERS[prefix]?.exec(name)
  return { style, corners: corner ? corner[1] : null }
}
