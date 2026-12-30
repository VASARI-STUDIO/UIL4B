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
