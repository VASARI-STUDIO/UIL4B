import { LIVE_TOOLS, route } from '../spectrum/spectrumFacts.js'
import { BOOKMARK_FOLDERS } from './bookmarkFolders.js'
import { BLUE, INK, KIT_COLOURS, PHOTO, WHITE } from './uil4bKit.js'

// THE DATA OF THE BOOKMARKS SECTION (`#bookmarks`), on a computer and on a phone. No React here, so
// the rules it depends on can be tested on their own. The lines are bookmarkLines.js.

// The tools outside beta, in order: [tool id, glyph key, group]. The name and
// the link come from the tool tree, so a renamed or removed tool shows up here.
const TOOL_ROWS = [
  ['palette', 'palette', 0], ['semantic', 'semantic', 0], ['tint', 'tint', 0],
  ['gradient', 'gradient', 0], ['contrast', 'contrast', 0],
  ['font-gallery', 'gallery', 1], ['font-pair', 'pair', 1], ['type-scale', 'scale', 1],
  ['icons', 'icons', 2], ['emoji', 'emoji', 2],
  ['file-converter', 'convert', 3], ['ratio', 'ratio', 3], ['alt-text', 'alt', 3],
]

export const TOOLS = TOOL_ROWS.map(([id, key, group]) => {
  const live = LIVE_TOOLS.find((t) => t.id === id)
  if (!live) throw new Error(`bookmarks: "${id}" is not a live tool`)
  return { id, key, group, name: live.label, href: route(id) }
})

export const GROUPS = ['Colour', 'Type', 'Icons', 'Images']
export const DOT = ['#E07A5F', '#E9B949', '#98B98C', '#7088C6']

// Each folder's bookmarks as [title, tool index]. Names and counts come from
// bookmarkFolders.js (the proof bar quotes the same total); a test holds the
// two lists to the same length.
const ITEMS = [
  [['Palette generator', 0], ['Brand colour palettes', 0], ['UI colour roles', 1], ['Light and dark theme colours', 1], ['Tints and shades', 2], ['Colour scale maker', 2], ['Gradient generator', 3], ['CSS gradients', 3], ['Contrast checker', 4], ['Accessible colour pairs', 4]],
  [['Free font library', 5], ['Font previews', 5], ['Font pairings', 6], ['Heading and body pairs', 6], ['Type scale calculator', 7], ['Modular scale', 7]],
  [['Free SVG icons', 8], ['Icon search', 8], ['Emoji copy and paste', 9], ['Emoji search', 9]],
  [['PNG to WebP converter', 10], ['Image compressor', 10], ['Aspect ratio calculator', 11], ['Screen PPI calculator', 11], ['Alt text generator', 12], ['Image description writer', 12]],
]
export const FOLDERS = BOOKMARK_FOLDERS.map((f, i) => ({ name: f.name, count: f.count, items: ITEMS[i] }))

/** The tool's bookmarks across all folders, for its hidden description. */
export const bookmarksOf = (j) => FOLDERS.flatMap((f) => f.items).filter((b) => b[1] === j).map((b) => b[0])

// ── the UI L4B kit sample ──────────────────────────────────────────────────────
export const luminance = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
/** WCAG 2 contrast ratio of two #RRGGBB colours. */
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
export const KIT_INK = INK
export const KIT_WHITE = WHITE
export const PALETTE = KIT_COLOURS.map((c) => ({ ...c, ink: contrastRatio(c.hex, INK) >= contrastRatio(c.hex, WHITE) ? INK : WHITE }))
export const CONTRAST_PAIR = { fg: WHITE, bg: BLUE, label: 'White on L4B Blue' }
export const CONTRAST = contrastRatio(CONTRAST_PAIR.fg, CONTRAST_PAIR.bg)
export const CONTRAST_TEXT = CONTRAST.toFixed(1)
export const PASSES_AA = CONTRAST >= 4.5
export const EMOJI = ['\u{1F3A8}', '\u{1F521}', '\u{1F4E6}', '\u{1F516}', '✅', '✨']
export const EMOJI_NAME = 'sparkles'
export const EMOJI_CODE = `U+${EMOJI[EMOJI.length - 1].codePointAt(0).toString(16).toUpperCase()}`
export const ALT_TEXT = PHOTO.alt
export const TYPE_BASE = 15
export const TYPE_RATIO = 1.618
export const TYPE_SCALE = [3, 2, 1, 0].map((n) => Math.round(TYPE_BASE * TYPE_RATIO ** n))
