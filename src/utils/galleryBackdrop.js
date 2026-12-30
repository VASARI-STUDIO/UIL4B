// The picture an open Font Gallery band shows behind its family name.
//
// There are 30 under public/gallery-bg, one subject each, used on both grounds. A
// family has its own picture, from its name. A list shows it unless a row just above has it.
//
// Each is a small base picture, 1086 x 325, as `print-<name>.avif` and `print-<name>.webp`.
// The page draws the print dots over it (printPicture.js), so one size serves every width.
// Where each photo came from is in public/gallery-bg/SOURCES.md.

export const BACKDROP_BASE = '/gallery-bg/'

// The width up to which the gallery uses its phone layout.
export const BACKDROP_SMALL = '(max-width: 767px)'

// The number is the part of the picture a phone keeps, from 0 (left) to 1 (right). The
// order is part of the choice: reordering the list changes which family gets which.
const PICTURES = {
  jellyfish: 0.65,
  frog: 0.8,
  strawberry: 0.8,
  turtle: 0.75,
  snail: 0.7,
  kiwi: 0.5,
  marble: 0.6,
  clownfish: 0.8,
  owl: 0.5,
  peacock: 0.3,
  fern: 0.5,
  maple: 0.5,
  sunflower: 0.5,
  chillies: 0.5,
  cat: 0.7,
  tiger: 0.4,
  tulip: 0.2,
  zebra: 0.35,
  ladybird: 0.6,
  butterfly: 0.3,
  eye: 0.5,
  toadstool: 0.5,
  poppy: 0.25,
  flamingo: 0.25,
  lemon: 0.85,
  chameleon: 1,
  orange: 0.8,
  balloon: 0.6,
  greek: 0.7,
  giraffe: 0.6,
}
const NAMES = Object.keys(PICTURES)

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

const urlOf = (name) => `${BACKDROP_BASE}print-${name}.webp`
const avifOf = (url) => url.replace(/\.webp$/, '.avif')

// A number from a family's name.
const SEED = 19129
export function nameNumber(family) {
  let n = SEED
  const name = String(family || '')
  for (let i = 0; i < name.length; i++) n = (Math.imul(n, 31) + name.charCodeAt(i)) >>> 0
  return (n ^ (n >>> 15)) >>> 0
}

// A family's own picture, named by its WebP. A colour family has none.
export function backdropFor(family) {
  if (COLOUR_FAMILIES.has(family)) return null
  return urlOf(NAMES[nameNumber(family) % NAMES.length])
}

// The pictures for a list, in its order. A family keeps its own unless one of the last
// ROWS_APART pictures is the same: then it takes the next one in the list that is free.
export const ROWS_APART = 12
export function backdropsFor(families) {
  const pictures = new Map()
  const last = []
  for (const family of families) {
    let url = backdropFor(family)
    if (url) {
      for (let at = nameNumber(family); last.includes(url); at++) url = urlOf(NAMES[(at + 1) % NAMES.length])
      last.push(url)
      if (last.length > ROWS_APART) last.shift()
    }
    pictures.set(family, url)
  }
  return pictures
}

export const backdropUrls = () => NAMES.map(urlOf)

export const backdropFocus = (url) => PICTURES[/print-(.+)\.webp$/.exec(url || '')?.[1]] ?? 0.5

const loaded = new Map()
const loading = new Map()

// The picture's <img>, once it is in and decoded.
export const backdropReady = (url) => loaded.get(url)

// Fetches a picture once, however many bands ask for it. A <picture> makes the browser's
// own choice of format. One that fails resolves false, and a later ask tries again.
export function loadBackdrop(url) {
  if (loaded.has(url)) return Promise.resolve(true)
  if (typeof document === 'undefined') return Promise.resolve(false)
  if (loading.has(url)) return loading.get(url)
  const picture = document.createElement('picture')
  const source = document.createElement('source')
  source.type = 'image/avif'
  source.srcset = avifOf(url)
  const img = document.createElement('img')
  picture.append(source, img)
  // Decoded before it is used, so drawing it never waits on the main thread.
  const job = new Promise((resolve) => {
    img.onload = () => img.decode().catch(() => {}).then(() => { loaded.set(url, img); resolve(true) })
    img.onerror = () => resolve(false)
    img.src = url
  }).finally(() => loading.delete(url))
  loading.set(url, job)
  return job
}

// Fetches ahead for the bands on the screen: when the page is idle, one at a time, and
// never for someone saving data.
const queue = new Set()
let running = false
export function queueBackdrop(url) {
  if (loaded.has(url) || typeof window === 'undefined' || navigator.connection?.saveData) return
  queue.add(url)
  if (running) return
  running = true
  const run = async () => {
    for (const next of queue) { queue.delete(next); await loadBackdrop(next) }
    running = false
  }
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 2000 })
  else setTimeout(run, 600)
}
