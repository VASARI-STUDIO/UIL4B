// The live studio kits the homepage shows: one entry per kit. A new kit is one entry here plus its
// pictures in public/home-exports/v2/<id>/ (made by scripts/render-home-kit-pages.mjs and scripts/shrink-home-kit-pages.py); nothing else lists kits.
//
// `pages` is the kit's guideline pages in order, by name; the book shows every one. `shot`
// names the page the Studio kits row shows.
// Files: p01-m / p01-l are page 1 (sheet tile, large); strip.webp is every page small, side by side.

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
    pages: Object.freeze([
      'cover', 'contents', 'who', 'open-brand', 'lines', 'open-logo', 'mark', 'versions', 'space', 'misuse', 'open-graphic',
      'device', 'imagery', 'open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion', 'open-type', 'faces', 'scale',
      'open-use', 'social', 'assets',
    ]),
  }),
])

const pad = (n) => String(n).padStart(2, '0')
const capitalise = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** The kit the book shows: the first one listed, open on a page that shows the brand in use. */
export const FEATURED_KIT = { ...KITS[0], shot: 'social' }

/** A page's name as words: "open-logo" is "Open logo". */
export const pageLabel = (kit, n) => capitalise(kit.pages[n - 1].replace(/-/g, ' '))

/** One page's picture. `tag` is m (tile) or l (large). */
export const kitPageSrc = (kit, n, tag) => `${DIR}/${kit.id}/p${pad(n)}-${tag}.webp`

// strip.webp (scripts/kit-strip.py): each page 120 wide, with 2 of its own edge colour either side so none shows its neighbour.
const CELL = 124 / 120
const EDGE = 2 / 120

/** One page of the kit's strip picture as a background, so 25 thumbnails are one request. */
export function kitStripThumb(kit, n) {
  const wide = kit.pages.length * CELL
  return {
    backgroundImage: `url(${DIR}/${kit.id}/strip.webp)`,
    backgroundSize: `${(wide * 100).toFixed(3)}% 100%`,
    backgroundPosition: `${(((n - 1) * CELL + EDGE) / (wide - 1) * 100).toFixed(4)}% 0`,
  }
}

/** The page number a kit's book opens on. */
export const shotPage = (kit) => kit.pages.indexOf(kit.shot) + 1

/** Every page of one kit, as the viewer takes them. */
export function viewerPagesFor(kit) {
  return kit.pages.map((_, i) => ({
    src: kitPageSrc(kit, i + 1, 'l'),
    alt: `${kit.name} visual guidelines, page ${i + 1}, ${pageLabel(kit, i + 1).toLowerCase()}`,
    kind: pageLabel(kit, i + 1),
  }))
}
