// What a community item hands the shared preview frame: the legend and flag for a palette, the
// gradient model the Gradient scenes paint. Pure, so the numbers can be tested without a browser.
// Every figure comes from the item's own colours.
import { slotColours, tokens, legendEntries, worstColour } from '../tool-previews/palette/tokens.js'
import { gradientItemCss } from '../../data/gradientGallery.js'
import { gradientCssText } from '../../utils/gradientExport.js'
import { meshLayoutPoints, meshGround } from '../../utils/gradientPreviewStyles.js'

/** Palette tokens, the legend with true ratios, and the footer flag, as the Palette tool's dialog derives them. */
export function paletteStage(colours, dark) {
  const t = tokens(slotColours(colours), dark)
  const legend = [
    ...legendEntries(t).map((r) => ({ ...r, hex: r.colour })),
    { key: 'status', name: 'Status, 3', tagName: 'Status', swatch: `conic-gradient(${t.ok} 0 33%, ${t.warn} 0 66%, ${t.err} 0)` },
  ]
  const worst = worstColour(t)
  const flag = worst.fails ? `${worst.name} ${worst.text} as text` : null
  return { t, legend, flag }
}

/** The `g` the Gradient scenes and text check read, built from a gallery row. */
export function gradientStage(item) {
  const stops = [...item.stops].sort((a, b) => a.position - b.position)
  const oklch = item.space === 'oklch'
  const mesh = item.type === 'Mesh'
    ? { points: meshLayoutPoints(stops, oklch, item.mesh), ground: meshGround(stops) }
    : null
  return {
    paint: gradientItemCss(item),
    stops,
    type: item.type,
    angle: item.angle,
    oklch,
    mesh,
    cssCode: gradientCssText(item.type, item.angle, stops, item.space, item.mesh, item.centre),
  }
}
