// The person's own page pictures for the Edit mode's strip and Pages tab, drawn from the book the stage already holds (no extra call).
// Pure: no DOM, so a test can run it.
import { bookWithLayout } from '../../components/export/kitWall.js'
import { wallLayout } from '../exportWall.js'
import { MAX_DOC_CHARS } from './frameBridge.js'

const CSP_META = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/i

/**
 * What the pictures are drawn from: for each page id, the newest book that holds it. A page taken out of the book keeps the last one
 * that did; `ids` are the pages of the newest book. `key` is the kit and page size; another key starts again. A redraw in progress or a failed one keeps what is there.
 */
export function nextBook(prev, key, live) {
  const same = prev?.key === key ? prev : null
  if (!live?.html || !live.count || same?.html === live.html) return same
  const seen = { ...same?.seen }
  ;(live.ids || []).forEach((id, i) => { seen[id] = { html: live.html, count: live.count, n: i + 1 } })
  return { key, html: live.html, ids: live.ids || [], seen }
}

/**
 * One page of the book as a document for a sealed frame: the server's own document (its CSP meta kept, no script of ours) with the
 * layout that shows page `n` alone at `width`. '' (fail closed: no picture) when it is too big or carries no CSP.
 */
export function thumbDoc(source, size, width) {
  const html = source?.html
  if (typeof html !== 'string' || html.length > MAX_DOC_CHARS || !CSP_META.test(html)) return ''
  const { css } = wallLayout({ count: source.count, size, columns: 1, width, one: source.n, gap: 0, pad: 0, peek: 0 })
  return css ? bookWithLayout(html, css) : ''
}
