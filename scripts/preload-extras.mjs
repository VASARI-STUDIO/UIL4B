// Head preloads for what a route asks for only after the app has started, so the
// request leaves with the first scripts. Read by scripts/prerender.mjs.
import { pieceById } from '../src/data/communityShowcase.js'

export function extraPreloads(route) {
  const id = /^\/community\/([^/]+)$/.exec(route)?.[1]
  const image = id && pieceById(id)?.image.large
  if (!image) return ''
  // The source <picture> will pick; a browser without that format skips the preload.
  const [href, type] = image.avif ? [image.avif, 'image/avif'] : [image.webp, 'image/webp']
  return `<link rel="preload" as="image" href="${href}" type="${type}" fetchpriority="high">`
}
