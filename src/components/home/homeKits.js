// The live studio kits the homepage shows: one entry per kit. A new kit is one entry here plus its
// pictures in public/home-exports/v2/<id>/ (made by the render converter); nothing else lists kits.
//
// `pro` is the kit's guideline pages in order, by name; `free` is the pages its Free file keeps, in
// the Free file's own order. A Free page is the Pro page with the same name. `shot` names the
// page the Studio kits row shows.
// Files: p01-s / p01-m / p01-l are Pro page 1 (strip thumb, sheet tile, large); f01-l is Free page 1.

import { EXPORT_THEMES } from '../../data/exportThemes'

const DIR = '/home-exports/v2'

// The kit's name as the export dialog lists it; `name` is the sample brand drawn on its pages.
const dialogName = (theme) => {
  const found = EXPORT_THEMES.find((t) => t.id === theme)
  if (!found) throw new Error(`no export theme ${theme}`)
  return found.name
}

export const KITS = Object.freeze([
  Object.freeze({
    id: 'quarterday',
    theme: '38-foundry',
    kitName: dialogName('38-foundry'),
    name: 'Quarterday',
    business: 'A tax set-aside app',
    shot: 'palette',
    pro: Object.freeze([
      'cover', 'contents', 'who', 'open-logo', 'mark', 'versions', 'space', 'misuse', 'open-tokens', 'palette', 'system',
      'pairs', 'tints', 'faces', 'scale', 'weights', 'grid', 'open-parts', 'device', 'type-use', 'states', 'money', 'voice',
      'words', 'open-use', 'digital', 'print', 'social', 'imagery', 'assets', 'summary', 'contact',
    ]),
    free: Object.freeze(['cover', 'palette', 'system', 'tints', 'faces', 'scale', 'assets']),
  }),
  Object.freeze({
    id: 'fernhook',
    theme: '42-fieldwork',
    kitName: dialogName('42-fieldwork'),
    name: 'Fernhook',
    business: 'An event-delivery API company',
    shot: 'palette',
    pro: Object.freeze([
      'cover', 'contents', 'summary', 'who', 'open-brand', 'lines', 'voice', 'words', 'open-logo', 'mark', 'versions', 'space',
      'misuse', 'open-graphic', 'device', 'grid', 'imagery', 'open-colour', 'palette', 'system', 'tints', 'pairs', 'proportion',
      'open-type', 'faces', 'scale', 'type-use', 'open-use', 'report', 'print', 'digital', 'terminal', 'social', 'contact',
    ]),
    // Its Free file has twelve pages for now; the seven-page one replaces this list when it lands.
    free: Object.freeze(['cover', 'contents', 'summary', 'mark', 'versions', 'device', 'palette', 'system', 'faces', 'scale', 'report', 'contact']),
  }),
])

const pad = (n) => String(n).padStart(2, '0')
const capitalise = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** The kit the book and the sheet show: the first one listed. */
export const FEATURED_KIT = KITS[0]

/** A page's name as words: "open-logo" is "Open logo". */
export const pageLabel = (kit, n) => capitalise(kit.pro[n - 1].replace(/-/g, ' '))

/** The Pro page number (1-based) each of the kit's Free pages is. */
export const freeToPro = (kit) => kit.free.map((name) => {
  const at = kit.pro.indexOf(name)
  if (at < 0) throw new Error(`${kit.id}: Free page ${name} is not a Pro page`)
  return at + 1
})

export const isProOnly = (kit, n) => !freeToPro(kit).includes(n)

/** One page's picture. `tag` is s (strip), m (tile) or l (large). `free` picks the Free file's render of the page. */
export function kitPageSrc(kit, n, tag, free = false) {
  if (free) return `${DIR}/${kit.id}/f${pad(freeToPro(kit).indexOf(n) + 1)}-${tag}.webp`
  return `${DIR}/${kit.id}/p${pad(n)}-${tag}.webp`
}

/** The page number the Studio kits row shows for a kit. */
export const shotPage = (kit) => kit.pro.indexOf(kit.shot) + 1

/** How many grid columns make the contact sheet end on a full row, from `options`; else the most even last row. */
export function sheetColumns(count, options = [5, 6, 7, 8]) {
  const rest = (cols) => (count % cols === 0 ? cols : count % cols)
  return options.reduce((best, cols) => (rest(cols) > rest(best) ? cols : best), options[0])
}

/** The pages of one kit on one plan, as the viewer takes them. */
export function viewerPagesFor(kit, free) {
  const list = free ? freeToPro(kit) : kit.pro.map((_, i) => i + 1)
  return list.map((n) => ({
    src: kitPageSrc(kit, n, 'l', free),
    alt: `${kit.name} visual guidelines on ${free ? 'Free' : 'Pro'}, page ${n}, ${pageLabel(kit, n).toLowerCase()}`,
    kind: `Page ${n} of ${kit.pro.length}, ${pageLabel(kit, n).toLowerCase()}`,
  }))
}
