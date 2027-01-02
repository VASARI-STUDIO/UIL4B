// Head preloads for what a route asks for only after the app has started, so the
// request leaves with the first scripts. Read by scripts/prerender.mjs.
import { readFileSync } from 'node:fs'
import { pieceById } from '../src/data/communityShowcase.js'
import { BACKDROP_SMALL, backdropFor } from '../src/utils/galleryBackdrop.js'

const FONT_TOOLS = new Set(['/create/font-gallery', '/create/font-pair'])

// The picture behind the gallery's first card is the biggest thing on a phone's first screen, and
// the app only asked for it once everything else had run. The same picture serves both grounds.
// No fetchpriority: it must not push ahead of the page's own styles.
function firstBackdropPreloads() {
  const { fonts } = JSON.parse(readFileSync(new URL('../public/data/font-catalogue.json', import.meta.url), 'utf8'))
  const picture = backdropFor(fonts[0].family)
  if (!picture) return ''
  return `<link rel="preload" as="image" href="${picture.replace(/\.webp$/, '.avif')}" type="image/avif" media="${BACKDROP_SMALL}">`
}

// index.html preloads Geist Mono for every page, because the search button in the header shows its
// shortcut in it from 1100px. Below that these first screens have no mono text, so their shells ask
// for it early only where it shows; anywhere else the style sheet fetches it if it is ever needed.
const MONO_FROM = new Map([
  ...['/plans', '/tools', '/discover', '/discover/palettes', '/discover/gradients', '/learn', '/learn/help', '/community', '/projects', '/checkout', '/settings',
    '/create/palette', '/create/icons', '/create/icons/groups', '/create/emoji', '/create/file-converter', '/create/3d-converter', '/create/aspect-ratio', '/create/alt-text',
  ].map((route) => [route, 1100]),
  // These show it from tablet widths.
  ...['/create/gradient', '/create/font-gallery', '/create/font-pair', '/login'].map((route) => [route, 600]),
])
const MONO_PRELOAD = '<link rel="preload" href="/fonts/geist-mono-latin.woff2" as="font" type="font/woff2" crossorigin>'

export function monoWhereShown(html, route) {
  const from = MONO_FROM.get(route)
  if (!from) return html
  if (!html.includes(MONO_PRELOAD)) throw new Error(`prerender: ${route} has no Geist Mono preload to narrow; index.html has changed shape.`)
  return html.replace(MONO_PRELOAD, MONO_PRELOAD.replace(' crossorigin>', ` media="(min-width:${from}px)" crossorigin>`))
}

export function extraPreloads(route) {
  // `crossorigin` matches the app's own same-origin fetch, so the file is fetched once.
  if (FONT_TOOLS.has(route)) {
    const list = '<link rel="preload" as="fetch" href="/data/font-catalogue.json" crossorigin>'
    return route === '/create/font-gallery' ? list + firstBackdropPreloads() : list
  }
  const id = /^\/community\/([^/]+)$/.exec(route)?.[1]
  const image = id && pieceById(id)?.image.large
  if (!image) return ''
  // The source <picture> will pick; a browser without that format skips the preload.
  const [href, type] = image.avif ? [image.avif, 'image/avif'] : [image.webp, 'image/webp']
  return `<link rel="preload" as="image" href="${href}" type="${type}" fetchpriority="high">`
}
