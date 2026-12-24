// The live studio kits the homepage shows: one entry per kit. A new kit is one entry here plus its
// pictures in public/home-exports/v2/<id>/ (made by scripts/render-home-kit-pages.mjs and scripts/shrink-home-kit-pages.py); nothing else lists kits.
//
// `pages` is the kit's guideline pages in order, by name; the book and the sheet show every one. `shot`
// names the page the Studio kits row shows, and `use` the one it shows on a phone, where only a bold page reads.
// Files: p01-s / p01-m / p01-l are page 1 (strip thumb, sheet tile, large).

import { EXPORT_THEMES } from '../../data/exportThemes.js'
import { BRAND, KIT_BUSINESS } from './uil4bKit.js'

const DIR = '/home-exports/v2'

// The kit's name as the export dialog lists it; `name` is the brand shown on its pages.
const dialogName = (theme) => {
  const found = EXPORT_THEMES.find((t) => t.id === theme)
  if (!found) throw new Error(`no export theme ${theme}`)
  return found.name
}

export const KITS = Object.freeze([
  Object.freeze({
    id: 'uil4b-foundry',
    theme: '38-foundry',
    kitName: dialogName('38-foundry'),
    name: BRAND,
    business: KIT_BUSINESS,
    shot: 'palette',
    use: 'social',
    pages: Object.freeze([
      'cover', 'contents', 'who', 'open-logo', 'mark', 'versions', 'space', 'misuse', 'open-tokens', 'palette', 'system',
      'pairs', 'tints', 'faces', 'scale', 'weights', 'grid', 'open-parts', 'device', 'open-use', 'digital', 'social',
      'imagery', 'assets', 'summary',
    ]),
  }),
  Object.freeze({
    id: 'uil4b-fieldwork',
    theme: '42-fieldwork',
    kitName: dialogName('42-fieldwork'),
    name: BRAND,
    business: KIT_BUSINESS,
    shot: 'palette',
    use: 'social',
    pages: Object.freeze([
      'cover', 'contents', 'who', 'open-brand', 'lines', 'open-logo', 'mark', 'versions', 'space', 'misuse', 'open-graphic',
      'device', 'imagery', 'open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion', 'open-type', 'faces', 'scale',
      'open-use', 'social', 'assets',
    ]),
  }),
])

const pad = (n) => String(n).padStart(2, '0')
const capitalise = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** The kit the book and the sheet show: the first one listed. */
export const FEATURED_KIT = KITS[0]

/** A page's name as words: "open-logo" is "Open logo". */
export const pageLabel = (kit, n) => capitalise(kit.pages[n - 1].replace(/-/g, ' '))

/** One page's picture. `tag` is s (strip), m (tile) or l (large). */
export const kitPageSrc = (kit, n, tag) => `${DIR}/${kit.id}/p${pad(n)}-${tag}.webp`

/** The page number the Studio kits row shows for a kit. */
export const shotPage = (kit) => kit.pages.indexOf(kit.shot) + 1

export const inUsePage = (kit) => kit.pages.indexOf(kit.use) + 1

/** How many grid columns make the contact sheet end on a full row, from `options`; else the most even last row. */
export function sheetColumns(count, options = [5, 6, 7, 8]) {
  const rest = (cols) => (count % cols === 0 ? cols : count % cols)
  return options.reduce((best, cols) => (rest(cols) > rest(best) ? cols : best), options[0])
}

/** Every page of one kit, as the viewer takes them. */
export function viewerPagesFor(kit) {
  return kit.pages.map((_, i) => ({
    src: kitPageSrc(kit, i + 1, 'l'),
    alt: `${kit.name} visual guidelines, page ${i + 1}, ${pageLabel(kit, i + 1).toLowerCase()}`,
    kind: `Page ${i + 1} of ${kit.pages.length}, ${pageLabel(kit, i + 1).toLowerCase()}`,
  }))
}
