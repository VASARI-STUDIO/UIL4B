// The pages the homepage showcase shows: six kinds of page, each drawn by today's guideline kits for a sample brand.
// scripts/render-home-showcase.mjs draws them with the export engine and scripts/shrink-home-showcase.py makes the files,
// public/home-showcase/<slot id>/<page id>-<t|l>.webp: a thumbnail and the size the page viewer opens.

import { EXPORT_PAGES, EXPORT_THEMES, FREE_KIT } from '../../data/exportThemes.js'

/** The kinds of page in picker order. `label` is the pill's text and the word in alt text. */
export const SHOWCASE_KINDS = Object.freeze([
  Object.freeze({ id: 'cover', label: 'Cover' }),
  Object.freeze({ id: 'logo', label: 'Logo' }),
  Object.freeze({ id: 'colour', label: 'Colour' }),
  Object.freeze({ id: 'type', label: 'Typography' }),
  Object.freeze({ id: 'graphics', label: 'Graphics' }),
  Object.freeze({ id: 'in-use', label: 'In use' }),
])

/** The kind selected on load. */
export const DEFAULT_KIND_ID = 'in-use'

const THUMB_H = 600
const LARGE_H = 1080

// One place: a kit, the sample brand filled into it, the page size, and the kit's page for each kind, in order.
function slot(kitId, brandId, brand, business, page, ids) {
  const kit = EXPORT_THEMES.find((t) => t.id === kitId)
  if (!kit) throw new Error(`no export kit ${kitId}`)
  const { w, h } = EXPORT_PAGES[page]
  return Object.freeze({
    id: `${kitId.replace(/^\d+-/, '')}-${brandId}`,
    kitId, kit: kit.name, tier: kitId === FREE_KIT ? 'free' : 'pro',
    brandId, brand, business, page, ratio: w / h,
    pages: Object.freeze(Object.fromEntries(SHOWCASE_KINDS.map((k, i) => [k.id, ids[i]]))),
  })
}

export const SHOWCASE_SLOTS = Object.freeze([
  slot('45-uil4b', 'plumbline', 'Plumbline', 'builder', '16x9', ['cover', 'open-mark', 'palette', 'type', 'social', 'slides']),
  slot('45-uil4b', 'kerbside', 'Kerbside', 'bike courier', '16x9', ['cover', 'mark', 'palette', 'type', 'open-expression', 'social']),
  slot('38-foundry', 'northern-current', 'Northern Current', 'rooftop solar', '16x9', ['cover', 'mark', 'palette', 'faces', 'imagery', 'social']),
  slot('42-fieldwork', 'shallow-end', 'Shallow End', 'swim school', '16x9', ['cover', 'mark', 'proportion', 'scale', 'imagery', 'social']),
  slot('43-daybook', 'saltbush', 'Saltbush', 'grocer', '16x9', ['cover', 'mark', 'palette', 'type', 'window', 'bags']),
  slot('38-foundry', 'encore', 'Encore', 'gig tickets', 'a4-portrait', ['cover', 'open-logo', 'palette', 'weights', 'device', 'digital']),
  slot('42-fieldwork', 'long-room', 'Long Room', 'art space', 'a4-portrait', ['cover', 'space', 'tints', 'open-type', 'device', 'assets']),
  slot('43-daybook', 'plumbline', 'Plumbline', 'builder', 'a4-portrait', ['cover', 'space', 'tone-scale', 'type-roles', 'who', 'merch']),
  slot('45-uil4b', 'two-shores', 'Two Shores', 'river ferry', 'a4-portrait', ['cover', 'mark-grounds', 'colour-roles', 'type', 'device', 'slides']),
  slot('38-foundry', 'margin', 'Margin', 'publisher', 'a4-portrait', ['cover', 'versions', 'pairs', 'scale', 'grid', 'assets']),
  slot('43-daybook', 'offcut', 'Offcut', 'invoicing app', 'a4-portrait', ['cover', 'misuse', 'pairs', 'price-board', 'boxes', 'job-sheet']),
])

/** The places in the row, left to right, by id, and the one in the middle on load: one for each kit, all wide, so that every page
    is large when it reaches the middle. To change a brand or one of its pages, change its line above. */
export const SHOWCASE_RUN = Object.freeze(['uil4b-plumbline', 'fieldwork-shallow-end', 'foundry-northern-current', 'daybook-saltbush'])
export const SHOWCASE_START = 'fieldwork-shallow-end'

/** One page's picture at a size: `t` for the row on an ordinary screen, `l` for the viewer and for sharper screens. */
export function showcaseImage(place, kindId, size = 't') {
  const page = place.pages[kindId]
  if (!page) throw new Error(`unknown showcase page kind ${kindId}`)
  const height = size === 'l' ? LARGE_H : THUMB_H
  return { webp: `/home-showcase/${place.id}/${page}-${size}.webp`, width: Math.round(height * place.ratio), height }
}

/** Every page of one place, as the page viewer takes them, opening on the kind that was clicked. */
export function viewerKit(place, kindId) {
  return {
    title: `${place.kit} kit`,
    tier: place.tier,
    brand: `${place.brand}, ${place.business}, sample brand`,
    start: SHOWCASE_KINDS.findIndex((k) => k.id === kindId),
    items: SHOWCASE_KINDS.map((k) => {
      const { webp, width, height } = showcaseImage(place, k.id, 'l')
      return { src: webp, width, height, kind: k.label, alt: `${place.brand} ${k.label.toLowerCase()} page, ${place.kit} kit` }
    }),
  }
}
