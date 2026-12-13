// What the icon customiser can do with one icon, decided in one place.
//
// `iconCapabilities(icon, artwork, opts)` reads the artwork (the sanitised SVG) once and says
// what kind of drawing it is, which controls apply, and what to say where one does not. The
// editor shows a control only when `show` is true; nothing is dimmed. Until the artwork has
// arrived the kind is 'unknown' and every section is in the same waiting state, so nothing
// appears and then goes away.
//
// Pack lists are used only for what the markup cannot tell: Logo.dev (no editor), the
// animated packs, and which sibling in the Styles tiles is a line style.
//
//   kind  stroke       drawn with strokes only
//         fill         drawn with fills only
//         mixed        strokes and fills together
//         duotone      fills, some on an opacity layer
//         multicolour  its own colours (several paints, a gradient)
//         animated     an animated pack, or the file animated before it was cleaned
//         unknown      no artwork yet
import { isMulticolourSvg } from './iconPaint.js'
import { colourRowState } from './iconColourRow.js'
import { viewBoxOf, renderScale, transformScale, clampStrokePx, roundAttr, STROKE_REFERENCE_SIZE } from './iconStroke.js'
import { ICON_SIZE_PRESETS } from './iconSize.js'
import { isAnimatedPack } from '../data/iconPackTiers.js'
import { COLORED_PACKS } from './iconEditable.js'

export const NOTE_FILL = 'This icon is drawn with fills, so it has no line to change.'
export const NOTE_COLOURS = 'This icon is drawn in its own colours, so it has no line to change.'
export const NOTE_ANIMATED = 'Edits apply to the still frame; the animated file keeps the original.'
export const NOTE_SHAPES = 'Phosphor draws its lines as shapes. Pick Light or Bold for a different weight.'
export const NOTE_MIXED = 'Only the outlined parts of this icon change.'

// Packs whose Regular style is a line drawing (measured on their own files): the Styles tiles
// offer it as the way back to a line icon from a filled style.
const LINE_REGULAR_PACKS = new Set([
  'lucide', 'tabler', 'iconoir', 'heroicons', 'akar-icons', 'mage', 'tdesign', 'hugeicons', 'iconamoon',
])
// The gallery's Editable category. The grid holds no artwork, so this is a pack-level hint:
// the packs whose Regular icons are line drawings the customiser restyles.
export const EDITABLE_PACKS = Object.freeze(['lucide', 'tabler', 'iconoir', 'heroicons'])
// Style ids that are a line drawing in a pack whose regular is not (or that has its own ids).
const LINE_STYLE_IDS = new Set(['solar-linear', 'solar-broken', 'solar-line-duo', 'icon-park-outline'])

const SHAPES = new Set(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'])
// Shapes whose outline is one closed smooth curve: a stroke on them has no ends and no corners,
// so the line cap and join have nothing to act on.
const NO_ENDS = new Set(['circle', 'ellipse'])
const NON_DRAWING = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'lineargradient', 'radialgradient', 'filter'])
const NO_PAINT = new Set(['none', 'transparent'])
const ATTR = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g

/**
 * One pass over the markup. Paints and widths are read as the browser inherits them, so a
 * root `fill="none" stroke="currentColor"` makes every child a stroked shape.
 * Returns the number of stroked and filled shapes, how many stroked ones have a line end or a
 * corner (`endedN`: not a circle or an ellipse), how many filled ones sit on an opacity
 * layer, and the stroke widths seen (user units, as painted: group scales applied).
 */
export function readArtwork(svg) {
  const out = { strokeN: 0, endedN: 0, fillN: 0, layeredFillN: 0, widths: new Map() }
  const text = String(svg ?? '')
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g
  const stack = [{ name: '', fill: 'black', stroke: 'none', width: 1, k: 1, layered: false, hidden: false }]
  let m
  while ((m = tagRe.exec(text))) {
    const [, closing, rawName, attrText, selfClosing] = m
    const name = rawName.toLowerCase()
    if (closing) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].name === name) { stack.length = i; break }
      continue
    }
    const up = stack[stack.length - 1]
    const a = {}
    ATTR.lastIndex = 0
    let at
    while ((at = ATTR.exec(attrText))) a[at[1].toLowerCase()] = (at[2] ?? at[3] ?? at[4] ?? '').trim().toLowerCase()
    const here = {
      name,
      fill: a.fill !== undefined && a.fill !== 'inherit' ? a.fill : up.fill,
      stroke: a.stroke !== undefined && a.stroke !== 'inherit' ? a.stroke : up.stroke,
      width: a['stroke-width'] !== undefined && Number.isFinite(parseFloat(a['stroke-width'])) ? parseFloat(a['stroke-width']) : up.width,
      k: up.k * (a.transform ? transformScale(a.transform) : 1),
      layered: up.layered || [a.opacity, a['fill-opacity']].some(v => v !== undefined && Number(v) < 1),
      hidden: up.hidden || NON_DRAWING.has(name),
    }
    if (SHAPES.has(name) && !here.hidden) {
      const stroked = !NO_PAINT.has(here.stroke) && here.stroke !== '' && here.width > 0
      // A line has no inside to fill.
      const filled = name !== 'line' && !NO_PAINT.has(here.fill) && here.fill !== ''
      if (stroked) {
        out.strokeN++
        if (!NO_ENDS.has(name)) out.endedN++
        const w = roundAttr(here.width * here.k)
        out.widths.set(w, (out.widths.get(w) || 0) + 1)
      }
      if (filled) { out.fillN++; if (here.layered) out.layeredFillN++ }
    }
    if (!selfClosing) stack.push(here)
  }
  return out
}

// The stroke width the artwork draws with, on the 24px reference the slider uses: the most
// common painted width, scaled by the viewBox. `null` when nothing is stroked.
function nativeStrokePx(read, svg) {
  let best = null
  for (const [w, n] of read.widths) if (!best || n > best[1] || (n === best[1] && w > best[0])) best = [w, n]
  if (!best) return null
  return clampStrokePx(roundAttr(best[0] * renderScale(STROKE_REFERENCE_SIZE, viewBoxOf(svg))))
}

/**
 * The kind to hold room for while the artwork has not arrived, from the pack alone: the
 * gallery's Editable packs are line drawings, the coloured packs are multicolour, the rest
 * are fills. `matchesRegular(pack, name)` is the grid's Regular test (optional). Never used
 * once the artwork is in hand.
 */
export function likelyKind(icon, matchesRegular) {
  if (!icon) return 'fill'
  if (icon.cdn && !icon.custom && COLORED_PACKS.has(icon.pack)) return 'multicolour'
  if (icon.cdn && !icon.custom && EDITABLE_PACKS.includes(icon.pack) && (!matchesRegular || matchesRegular(icon.pack, icon.name))) return 'stroke'
  return 'fill'
}

const HIDDEN = { show: false, enabled: false, note: '' }

// Which kind the artwork is. `animated` is true when the file animated before it was cleaned.
function kindOf(read, svg, animated) {
  if (animated) return 'animated'
  const { strokeN, fillN, layeredFillN } = read
  if (strokeN === 0 && fillN === 0) return 'fill'
  if ((fillN > 0 || strokeN === 0) && isMulticolourSvg(svg)) return 'multicolour'
  if (strokeN > 0 && fillN > 0) return 'mixed'
  if (strokeN > 0) return 'stroke'
  return layeredFillN > 0 && layeredFillN < fillN ? 'duotone' : 'fill'
}

/**
 * @param icon      the open icon: { pack, name, cdn, custom, pasted, logo, svg, filled }
 * @param artwork   the sanitised SVG text, or null until it arrives. May also be
 *                  { svg, animated } where `animated` says the raw file animated.
 * @param opts      { colourChosen, failed, inkDarkMax } for the colour row
 */
export function iconCapabilities(icon, artwork, opts = {}) {
  const svg = (artwork && typeof artwork === 'object' ? artwork.svg : artwork) || ''
  const animatedFile = !!(artwork && typeof artwork === 'object' && artwork.animated)
  const own = !!icon && !icon.custom && !icon.svg && !!icon.cdn
  const source = !icon ? 'none'
    : icon.logo ? 'logodev'
    : icon.custom ? 'custom'
    : icon.pasted || icon.svg ? 'pasted'
    : icon.cdn ? 'pack' : 'builtin'

  const base = {
    source,
    secondTone: { show: false, enabled: false, note: '' },
    sizes: { presets: ICON_SIZE_PRESETS, custom: true, aspect: 1 },
    styles: { show: source === 'pack' },
    nativeStroke: null,
    note: '',
    colourLabel: 'Text colour',
  }

  if (source === 'logodev') {
    return {
      ...base, kind: 'unknown', waiting: false,
      stroke: HIDDEN, lineStyle: HIDDEN, endsCorners: HIDDEN, colour: 'none', coloured: false,
      previewKind: 'none', styles: { show: false },
      exports: { svg: false, png: false, animatedSvg: false, copy: false, url: true },
    }
  }

  if (!svg) {
    const failed = !!opts.failed
    return {
      ...base, kind: 'unknown', waiting: !failed,
      stroke: HIDDEN, lineStyle: HIDDEN, endsCorners: HIDDEN,
      // Art that never arrived has no colour to describe: the row is left out, not called original.
      colour: failed ? 'none' : 'wait', coloured: false,
      previewKind: 'wait',
      exports: { svg: false, png: false, animatedSvg: false, copy: false, url: false },
    }
  }

  const read = readArtwork(svg)
  const kind = kindOf(read, svg, animatedFile || (own && isAnimatedPack(icon.pack)))
  const box = viewBoxOf(svg)
  const aspect = box.h > 0 ? box.w / box.h : 1
  const lines = kind === 'stroke' || kind === 'mixed'
  // Ends, corners and the line styles built from them only change something when a stroked
  // shape has a line end or a corner: a drawing of circles alone has neither.
  const hasEnds = lines && read.endedN > 0
  const on = { show: true, enabled: true, note: '' }
  const note = kind === 'mixed' ? NOTE_MIXED
    : kind === 'animated' ? NOTE_ANIMATED
    : kind === 'multicolour' ? NOTE_COLOURS
    : lines ? ''
    : (kind === 'fill' || kind === 'duotone') && icon.pack === 'ph' && !/-fill$/.test(icon.name || '') ? NOTE_SHAPES
    : NOTE_FILL

  // Pasted art is the person's own: its colour is theirs to change, unless it carries several
  // paints or a gradient, which one colour cannot replace. Pack art and saved art say their own
  // colours (several paints, or one that is not near-black). A saved icon from a mono pack is the
  // exception for one paint: that is a colour the person chose, not a brand's.
  const savedOfMonoPack = !!icon.custom && !(icon.cdn && COLORED_PACKS.has(icon.pack))
  const pastedMulticolour = source === 'pasted' && isMulticolourSvg(svg)
  let row = own || icon.custom || pastedMulticolour
    ? colourRowState({ inColouredPack: true, svg, inkDarkMax: opts.inkDarkMax, colourChosen: !!opts.colourChosen })
    : { coloured: false, row: 'choose' }
  if (savedOfMonoPack && row.row === 'brand') row = { coloured: false, row: 'choose' }

  return {
    ...base,
    kind,
    waiting: false,
    stroke: lines ? { ...on, note: kind === 'mixed' ? NOTE_MIXED : '' } : HIDDEN,
    lineStyle: hasEnds ? on : HIDDEN,
    endsCorners: hasEnds ? on : HIDDEN,
    colour: row.row,
    coloured: row.coloured,
    brandPaint: row.paint || null,
    colourLabel: kind === 'duotone' ? 'Original' : 'Text colour',
    nativeStroke: lines ? nativeStrokePx(read, svg) : null,
    sizes: { ...base.sizes, aspect },
    // A line icon renders live in the stage; art that has fills or its own colours is drawn as an image.
    previewKind: source === 'pack' && !lines ? 'image' : 'inline',
    note,
    exports: { svg: true, png: true, animatedSvg: kind === 'animated', copy: true, url: false },
  }
}

/**
 * The Styles tile that opens this icon's line drawing, or null when the open icon already is
 * one, or the pack has no line style. `tiles` are the resolved Styles tiles.
 */
export function lineSiblingStyle(pack, tiles) {
  if (!Array.isArray(tiles) || !tiles.length) return null
  const cur = tiles.find(t => t.current)
  const isLine = (t) => LINE_STYLE_IDS.has(t.id) || (t.id === 'regular' && LINE_REGULAR_PACKS.has(t.pack || pack))
  if (cur && isLine(cur)) return null
  return tiles.find(t => !t.current && isLine(t)) || null
}

/**
 * Whether a gallery tile can be restyled. The grid has no artwork, so this reads the icon's
 * own markup when it has some, and otherwise the pack: Regular in a line pack. `matches` is
 * the grid's Regular test, passed in so this stays free of the page.
 */
export function galleryEditable(icon, matchesRegular) {
  if (!icon || icon.logo) return false
  if (icon.svg) { const r = readArtwork(icon.svg); return r.strokeN > 0 }
  if (icon.custom) return false
  if (icon.cdn) return EDITABLE_PACKS.includes(icon.pack) && !!matchesRegular?.(icon.pack, icon.name)
  return !icon.filled
}
