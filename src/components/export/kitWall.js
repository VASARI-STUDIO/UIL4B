// Small pure helpers for the Export menu's page wall: the order pages are dealt in, how many columns a stage holds, which pages a
// one-page view shows, and the book document with the wall's layout CSS added. The numbers for the wall itself are
// src/utils/exportWall.js's.

/** Whole columns a stage of this width holds (the wall draws one more, cut by the right edge). A4 pages are taller, so they get more. */
export function wallColumns({ width, phone, a4 }) {
  if (phone) return 2
  const w = width || 1032
  return a4 ? (w >= 900 ? 4 : 3) : (w >= 700 ? 3 : 2)
}

/**
 * The order pages are shown in: the lead first, then the three beside it, the strong pages, the early quiet ones and the rest in book
 * order. `book` is a kit's { lead, three, loud, first }. `yours`, when given, is the person's own page and goes to the front.
 */
export function pageOrder(book, count, yours = 0) {
  const rest = Array.from({ length: count }, (_, i) => i + 1)
  const picks = [yours, book.lead, ...book.three, ...book.loud, ...book.first].filter((n) => n > 0 && n <= count)
  return [...new Set([...picks, ...rest])]
}

/** The page or pair a one-page view shows: a pair (left, right) for a tall page on a wide stage, else the page alone. */
export function spreadOf(n, count, { pairs }) {
  if (!pairs || n === 1) return [n]
  const a = n % 2 ? n - 1 : n
  return a + 1 <= count ? [a, a + 1] : [a]
}

/** The book's HTML with the wall's CSS added to its head. The document holds no script; the frame that shows it has no permissions. */
export function bookWithLayout(html, css) {
  const style = `<style>${String(css).replace(/<\/style/gi, '<\\/style')}</style>`
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => `${style}</head>`) : style + html
}

/** Rounds the live book's pages to the corner the wall's buttons and pictures have: each page is drawn scaled, so its own radius is larger. */
export function pageCorners(boxes, size, radius) {
  return boxes.map((b) => `html body section.pg[data-n="${b.n}"]{clip-path:inset(0 round ${Math.round((radius * size.w / b.w) * 100) / 100}px)}`).join('\n')
}

/**
 * The phone's opening view, swiped sideways: one large page and the rest in pairs. Returns a box for each page in `order`, the width of
 * the whole run, and the layout CSS for the live book (the same rules wallLayout writes for the wall).
 */
export function sideLayout({ order, size, width, height, gap = 8, pad = 16 }) {
  const ratio = size.w / size.h
  if (!(width > 0) || !(height > 0)) return { css: '', boxes: [], width: 0, height: 0 }
  // A wide page leaves the next pair showing at the right edge; a tall one takes the height.
  const h = ratio > 1 ? Math.min(height, (width - 60) / ratio) : height
  const small = (h - gap) / 2
  const boxes = order.map((n, i) => {
    if (!i) return { n, x: pad, y: 0, w: h * ratio, h }
    const col = Math.floor((i - 1) / 2)
    return { n, x: pad + h * ratio + gap + col * (small * ratio + gap), y: ((i - 1) % 2) * (small + gap), w: small * ratio, h: small }
  })
  const run = Math.max(...boxes.map((b) => b.x + b.w)) + pad
  const css = [
    'html,html body{margin:0;padding:0;background:transparent;display:block;gap:0}',
    `html body{position:relative;width:${run}px;height:${h}px;overflow:hidden}`,
    'html body section.pg{position:absolute;margin:0;transform-origin:0 0;break-after:auto}',
    ...boxes.map((b) => `html body section.pg[data-n="${b.n}"]{left:${b.x}px;top:${b.y}px;transform:scale(${b.w / size.w})}`),
  ].join('\n')
  return { css, boxes, width: run, height: h }
}
