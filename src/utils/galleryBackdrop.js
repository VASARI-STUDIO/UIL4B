// The image an open Font Gallery band shows behind its family name.
//
// There are 30 strips under public/gallery-bg: 20 for a dark ground (four each
// for sans, serif, display, script and mono) and 10 for a light one (two each).
// A family picks one from its kind, then from the sum of its name's character
// codes, so the same family always gets the same strip.
//
// Every strip is one plain subject at the right and one plain colour at the left,
// where the family name sits, with the same soft light and film grain on all 30.
//
// Each strip ships four files: `<name>.avif` and `<name>.webp` at 2172 x 650, and
// `<name>-m.avif` and `<name>-m.webp` at 1170 x 350 for a phone, where the band is
// 390 wide. A strip is named by its `<name>.webp` url, and every other file is
// worked out from that.

export const BACKDROP_BASE = '/gallery-bg/'

// The width up to which the gallery uses its phone layout, and so the small files.
export const BACKDROP_SMALL = '(max-width: 767px)'

// Each kind draws only on its own strips, on both grounds. The order inside each
// list is part of the choice: it is what the index lands on, so reordering a list
// changes which family gets which strip.
const SETS = {
  dark: {
    sans: ['dark-sans-metal', 'dark-sans-pebble', 'dark-sans-stars', 'dark-sans-dune'],
    serif: ['dark-serif-water', 'dark-serif-paper', 'dark-serif-pear', 'dark-serif-shell'],
    display: ['dark-display-velvet', 'dark-display-balloon', 'dark-display-tulip', 'dark-display-chilli'],
    script: ['dark-script-silk', 'dark-script-feather', 'dark-script-ribbon', 'dark-script-ink'],
    mono: ['dark-mono-ball', 'dark-mono-light', 'dark-mono-cube', 'dark-mono-spring'],
  },
  light: {
    sans: ['light-sans-sky', 'light-sans-metal'],
    serif: ['light-serif-leaf', 'light-serif-paper'],
    display: ['light-display-lemon', 'light-display-balloon'],
    script: ['light-script-silk', 'light-script-feather'],
    mono: ['light-mono-ball', 'light-mono-light'],
  },
}

// Google's colour families. Their letters carry their own colours and ignore the
// band's ink, so a coloured picture can hide them: they open on the plain ground.
// The list is `colorCapabilities` in fonts.google.com/metadata/fonts, 29 Dec 2026.
export const COLOUR_FAMILIES = new Set([
  'Aref Ruqaa Ink', 'Bitcount Grid Double Ink', 'Bitcount Grid Single Ink', 'Bitcount Ink',
  'Bitcount Prop Double Ink', 'Bitcount Prop Single Ink', 'Bitcount Single Ink', 'Blaka Ink',
  'Bungee Spice', 'Bungee Tint', 'Cairo Play', 'Coral Pixels', 'Foldit', 'Honk', 'Kalnia Glaze',
  'Nabla', 'Noto Color Emoji', 'Noto Znamenny Musical Notation', 'Reem Kufi Fun', 'Reem Kufi Ink',
  'Sixtyfour Convergence',
])

const KIND_OF_CATEGORY = {
  'sans-serif': 'sans',
  serif: 'serif',
  display: 'display',
  handwriting: 'script',
  monospace: 'mono',
}

const urlOf = (name) => `${BACKDROP_BASE}${name}.webp`

// The file for a strip's url in one format and size.
const fileOf = (url, ext, small) => url.replace(/\.webp$/, `${small ? '-m' : ''}.${ext}`)

const isSmall = () => typeof window !== 'undefined' && !!window.matchMedia?.(BACKDROP_SMALL).matches

// A CSS image for a strip: the browser takes the AVIF where it can read it and
// the WebP where it cannot.
export function backdropImage(url, small = false) {
  return `image-set(url(${fileOf(url, 'avif', small)}) type("image/avif"), url(${fileOf(url, 'webp', small)}) type("image/webp"))`
}

// The custom properties a band carries: the full size, and the small one the
// phone layout switches to in CSS.
export const backdropVars = (url) => ({
  '--fg-bgimg': backdropImage(url),
  '--fg-bgimg-m': backdropImage(url, true),
})

// The kind a Google category maps to; anything unknown reads as sans.
export function backdropKind(category) {
  return KIND_OF_CATEGORY[category] || 'sans'
}

// The sum of a name's UTF-16 character codes, the stable number a family's
// strip is picked by.
export function nameSum(family) {
  let sum = 0
  const name = String(family || '')
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i)
  return sum
}

// `ground` is 'dark' or 'light'; anything else is dark. A colour family has none.
export function backdropFor(family, category, ground) {
  if (COLOUR_FAMILIES.has(family)) return null
  const set = SETS[ground === 'light' ? 'light' : 'dark'][backdropKind(category)]
  return urlOf(set[nameSum(family) % set.length])
}

// Every strip for a ground, or just the four or two of one kind.
export function backdropUrls(ground, kind) {
  const set = SETS[ground === 'light' ? 'light' : 'dark']
  const lists = kind && set[kind] ? [set[kind]] : Object.values(set)
  return lists.flat().map(urlOf)
}

const loaded = new Set()
const queued = new Set()

// A strip is in per size, so a window resized across the phone breakpoint
// does not count the other size as fetched.
const keyOf = (url) => `${url}|${isSmall() ? 'm' : 'w'}`

// Fetches a strip and resolves once it can paint. It goes through a detached
// <picture> so the browser makes the same format choice the band's CSS makes,
// and the file it fetches is the one the band paints. A strip that is already
// in resolves at once; one that fails resolves false so a caller can carry on
// to the next.
export function loadBackdrop(url) {
  const key = keyOf(url)
  if (loaded.has(key)) return Promise.resolve(true)
  if (typeof document === 'undefined') return Promise.resolve(false)
  const small = isSmall()
  return new Promise((resolve) => {
    const picture = document.createElement('picture')
    const source = document.createElement('source')
    source.type = 'image/avif'
    source.srcset = fileOf(url, 'avif', small)
    const img = document.createElement('img')
    img.decoding = 'async'
    picture.append(source, img)
    const done = (ok) => {
      if (ok) loaded.add(key)
      resolve(ok)
    }
    img.onload = () => done(true)
    img.onerror = () => done(false)
    img.src = fileOf(url, 'webp', small)
  })
}

export const backdropReady = (url) => loaded.has(keyOf(url))

// Loads strips one after another, so a phone on a slow link never has several
// in flight at once. A url that is already queued or in is skipped.
export async function loadBackdropsInTurn(urls, shouldStop) {
  for (const url of urls) {
    if (shouldStop?.()) return
    const key = keyOf(url)
    if (loaded.has(key) || queued.has(key)) continue
    queued.add(key)
    await loadBackdrop(url)
    queued.delete(key)
  }
}
