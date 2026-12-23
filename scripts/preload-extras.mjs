// Head preloads for what a route asks for only after the app has started, so the
// request leaves with the first scripts. Read by scripts/prerender.mjs.
import { pieceById } from '../src/data/communityShowcase.js'

const FONT_TOOLS = new Set(['/create/font-gallery', '/create/font-pair'])

export function extraPreloads(route) {
  // `crossorigin` matches the app's own same-origin fetch, so the file is fetched once.
  if (FONT_TOOLS.has(route)) return '<link rel="preload" as="fetch" href="/data/font-catalogue.json" crossorigin>'
  const id = /^\/community\/([^/]+)$/.exec(route)?.[1]
  const image = id && pieceById(id)?.image.large
  if (!image) return ''
  // The source <picture> will pick; a browser without that format skips the preload.
  const [href, type] = image.avif ? [image.avif, 'image/avif'] : [image.webp, 'image/webp']
  return `<link rel="preload" as="image" href="${href}" type="${type}" fetchpriority="high">`
}
