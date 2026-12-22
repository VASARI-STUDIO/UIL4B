// The words the projects page uses for each tool, finding by what was typed, and which tools open with a colour.

import { setTintDraft } from '../../utils/colorHandoff'
import { TOOLS } from '../dashboard/tools'
import { grow, toHex } from './coverArt'

// [line under the name, other words people type]
const WORDS = {
  palette: ['A full palette from one colour', 'swatch scheme harmony brand colour color generator'],
  semantic: ['Success, warning and error', 'state status danger info tokens color'],
  tint: ['Light and dark steps of a colour', 'tints shades ramp lighten darken colour color'],
  gradient: ['Linear, radial, conic and mesh', 'css background blend colour color'],
  contrast: ['Can people read this pair?', 'wcag aa aaa accessibility a11y ratio legibility readable colour color'],
  icons: ['Search, then copy SVG or JSX', 'svg jsx symbol glyph pictogram'],
  emoji: ['Find an emoji and copy it', 'emoticon smiley unicode'],
  'font-gallery': ['Browse and test Google Fonts', 'typeface specimen typography'],
  'font-pair': ['Fonts that work together', 'pairing heading body google typography'],
  'type-scale': ['Text sizes that fit together', 'font size modular ratio rhythm typography'],
  'file-converter': ['Convert and compress media', 'image video compress resize webp gif mp4 png jpeg jpg avif frames'],
  ratio: ['Work out sizes and ratios', '16:9 4:3 crop ppi dimensions screen size instagram'],
  '3d-converter': ['Open and convert 3D files', 'mesh cad blender stl obj glb print'],
  'alt-text': ['Describe images with AI', 'accessibility a11y image description batch'],
}
const SHORT = { semantic: 'Semantic', contrast: 'Contrast', icons: 'Icons', emoji: 'Emoji', 'font-gallery': 'Fonts', 'file-converter': 'Converter', ratio: 'Aspect', '3d-converter': '3D Model' }

const bare = (hex) => hex.slice(1)
// Only the tools that read a colour when they open. `before` stages a one-time hand-off the tool consumes.
const TAKES = {
  palette: (hex) => ({ query: `?c=${grow(hex).map(bare).join(',')}` }),
  contrast: (hex) => ({ query: `?fg=${bare(hex)}` }),
  gradient: (hex) => ({ query: `?gs=${bare(hex)}-0_${bare(grow(hex)[2])}-100` }),
  tint: (hex) => ({ query: '', before: () => setTintDraft([hex]) }),
}

/** Where a tool opens with a held colour, `{ to, before? }`, or null when it cannot take one. */
export function colourHref(toolId, value) {
  const hex = toHex(value)
  const tool = TOOLS.find((t) => t.id === toolId)
  if (!hex || !tool || !TAKES[toolId]) return null
  const { query, before } = TAKES[toolId](hex)
  return { to: `${tool.href}${query}`, before }
}

export const PAGE_TOOLS = TOOLS.map((t) => ({
  id: t.id,
  name: t.name,
  href: t.href,
  short: SHORT[t.id] || t.name,
  line: WORDS[t.id]?.[0] || t.line,
  words: WORDS[t.id]?.[1] || t.keywords.join(' ').toLowerCase(),
  takes: !!TAKES[t.id],
}))

/** Name matches first, then words, then the start of anything said about the tool. */
export function matchTools(text) {
  const wanted = text.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!wanted.length) return []
  const score = (t) => {
    const name = t.name.toLowerCase()
    const keys = `${name} ${t.words}`.split(' ')
    const near = `${name} ${t.line.toLowerCase()} ${t.words}`.split(' ')
    if (wanted.every((w) => name.includes(w))) return name.startsWith(wanted[0]) ? 4 : 3
    if (wanted.every((w) => keys.includes(w))) return 2
    return wanted.every((w) => near.some((k) => k.startsWith(w))) ? 1 : 0
  }
  const hits = PAGE_TOOLS.map((t) => [score(t), t]).filter((x) => x[0]).sort((a, b) => b[0] - a[0])
  return hits.filter((x) => x[0] > 1 || hits[0][0] < 3).map((x) => x[1])
}

export const matchProjects = (projects, text) => projects.filter((p) => String(p.name || '').toLowerCase().includes(text.toLowerCase().trim()))

export const PARTIAL_CODE = /^#|^(rgb|hsl)a?\(/i

/** The colour a person typed or pasted (hex, rgb, hsl or a colour name that finds nothing else), else null. */
export function readColour(text, projects = []) {
  let v = text.trim().replace(/;$/, '')
  if (/^[0-9a-f]{6}$/i.test(v)) v = `#${v}`
  if (toHex(v)) return toHex(v)
  const named = /^[a-z]{3,}$/i.test(v) && !matchTools(v).length && !matchProjects(projects, v).length
  if (!/^(rgb|hsl)a?\(.+\)$/i.test(v) && !named) return null
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#010203'
  ctx.fillStyle = v
  const first = ctx.fillStyle
  ctx.fillStyle = '#040506'
  ctx.fillStyle = v
  return first === ctx.fillStyle ? toHex(first) : null
}
