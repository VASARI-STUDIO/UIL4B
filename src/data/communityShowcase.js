// The community showcase's sample pieces: UI L4B's own kit, drawn with the app's
// own export renders (the same pages the homepage shows). Every piece is labelled
// a sample wherever it is shown; nothing here is a real person's work, and there
// are no counts, likes or reviews attached to any of it.
//
// A piece is { id, title, maker, kind, topic, look, madeIn, colours, image,
// alt, fit, credit }. `image` is { thumb, large }, each { webp, width, height }
// (and `avif` where the file has one).
import { HOME_EXPORT_IMAGES, homeExportSrc } from '../components/home/homeExportsImages.js'
import { KITS, kitPageSrc } from '../components/home/homeKits.js'
import { BLUE, PALETTE_SAMPLE } from '../components/home/uil4bKit.js'

export const SHOWCASE_MAKERS = Object.freeze([
  { handle: 'uil4b', name: 'UI L4B', line: 'A workspace for brand and UI kits.', mark: BLUE },
])

export const SHOWCASE_KINDS_FILTER = Object.freeze(['Brand guide', 'UI kit', 'Icon', 'Palette'])

// A page from the home kit renders (public/home-exports/): AVIF and WebP, a thumbnail and a large size.
function render(id) {
  const meta = HOME_EXPORT_IMAGES[id]
  const ratio = meta.height / meta.width
  const at = (w) => ({
    avif: homeExportSrc(id, 'avif', w),
    webp: homeExportSrc(id, 'webp', w),
    width: w,
    height: Math.round(w * ratio),
  })
  return { thumb: at(meta.widths[meta.widths.length > 1 ? 1 : 0]), large: at(meta.width) }
}

// A page of a studio kit book (public/home-exports/v2/<kit>/): WebP only, 480 px for the tile and 1920 px for the page view.
const KIT = Object.fromEntries(KITS.map((k) => [k.id, k]))
const kitPage = (kitId, n) => ({
  thumb: { webp: kitPageSrc(KIT[kitId], n, 'm'), width: 480, height: 270 },
  large: { webp: kitPageSrc(KIT[kitId], n, 'l'), width: 1920, height: 1080 },
})

const LOOKS = Object.freeze({
  foundry: { name: 'Foundry', pro: true },
  fieldwork: { name: 'Fieldwork', pro: true },
  toolbook: { name: 'Toolbook', pro: false },
})

// The five the pieces are drawn in, in the order their palette page lists them.
const KIT_HEXES = Object.freeze([...PALETTE_SAMPLE])

function piece(id, title, look, image, kind, topic, madeIn, alt) {
  return {
    id, title, maker: 'uil4b', kind, topic, madeIn, alt,
    // Every sample is drawn in the kit's own colours. The icon set is one-colour drawings, not a palette.
    colours: kind === 'Icon' ? null : KIT_HEXES,
    look: look ? LOOKS[look] : null,
    image,
    credit: null,
  }
}

// Newest first.
export const SHOWCASE_PIECES = Object.freeze([
  piece('uil4b-foundry-cover', 'Brand guide cover', 'foundry', kitPage('uil4b-foundry', 1), 'Brand guide', 'Branding', 'Brand Kit',
    'UI L4B brand guide cover in the Foundry kit'),
  piece('uil4b-palette', 'Colour palette', 'toolbook', render('brandkit-palette'), 'Palette', 'Branding', 'Palette Builder',
    'UI L4B colour page, L4B Blue, Ink, Ivory and White with their values'),
  piece('uil4b-kit-screen', 'Kit screen', 'toolbook', render('kit-screen-light'), 'UI kit', 'Dashboard', 'Brand Kit',
    'A UI L4B screen built from its own UI kit'),
  piece('uil4b-fieldwork-cover', 'Brand guide cover', 'fieldwork', kitPage('uil4b-fieldwork', 1), 'Brand guide', 'Branding', 'Brand Kit',
    'UI L4B brand guide cover in the Fieldwork kit'),
  piece('uil4b-icon-set', 'Icon set', 'toolbook', render('uil4b-icon-set'), 'Icon', 'Branding', 'Icon Library',
    'UI L4B icon set page from the Toolbook kit'),
  piece('uil4b-foundry-typefaces', 'Typefaces', 'foundry', kitPage('uil4b-foundry', 14), 'Brand guide', 'Branding', 'Brand Kit',
    'UI L4B typefaces page in the Foundry kit'),
  piece('uil4b-book-screen', 'Brand book', 'toolbook', render('book-screen'), 'UI kit', 'Landing', 'Brand Kit',
    'UI L4B brand book page from the Toolbook kit'),
  piece('uil4b-fieldwork-palette', 'Colour fields', 'fieldwork', kitPage('uil4b-fieldwork', 15), 'Palette', 'Branding', 'Palette Builder',
    'UI L4B colour page in the Fieldwork kit'),
  piece('uil4b-style-guide', 'Style guide', 'toolbook', render('uil4b-style-guide'), 'Brand guide', 'Branding', 'Brand Kit',
    'UI L4B style guide page, portrait'),
  piece('uil4b-foundry-device', 'Device page', 'foundry', kitPage('uil4b-foundry', 19), 'UI kit', 'Dashboard', 'Brand Kit',
    'UI L4B device page in the Foundry kit'),
])

export const SHOWCASE_TOPICS = Object.freeze(['Landing', 'Dashboard', 'Branding'])

export const makerByHandle = (handle) => SHOWCASE_MAKERS.find((m) => m.handle === handle) || null
export const pieceById = (id) => SHOWCASE_PIECES.find((p) => p.id === id) || null
export const piecesBy = (handle) => SHOWCASE_PIECES.filter((p) => p.maker === handle)
export const isInspiration = (piece) => piece.kind === 'Photo'

/** The maker's name for a piece. */
export const makerName = (piece) => makerByHandle(piece.maker)?.name || ''

/**
 * Up to `n` pieces to show under a piece: the same maker's other pieces, or
 * when the maker has fewer than two, one piece from other makers.
 * Returns { head, pieces } where head is 'More from {Maker}' or 'More makers'.
 */
export function moreFor(piece, n = 3) {
  const own = SHOWCASE_PIECES.filter((p) => p.maker === piece.maker && p.id !== piece.id)
  if (own.length >= 2) return { head: `More from ${makerName(piece)}`, pieces: own.slice(0, n) }
  return { head: 'More makers', pieces: otherMakers(piece.maker, n) }
}

/** One piece from each of `n` other makers, newest first. */
export function otherMakers(handle, n = 3) {
  const seen = new Set([handle])
  const out = []
  for (const p of SHOWCASE_PIECES) {
    if (seen.has(p.maker)) continue
    seen.add(p.maker)
    out.push(p)
    if (out.length === n) break
  }
  return out
}

/** The text a search matches: title, maker, kind, topic. */
export const pieceHaystack = (piece) => `${piece.title} ${makerName(piece)} ${piece.kind} ${piece.topic}`.toLowerCase()
