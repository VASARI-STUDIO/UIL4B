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
 * The order pages are dealt in: the lead first (it takes the first two rows and columns), then loud pages and quiet pages so that two
 * loud ones never touch, not even at a corner. `book` is a kit's { lead, loud, first }; `count` its page count; `columns` the columns drawn.
 */
export function dealPages(book, count, columns) {
  const lead = book.lead
  const loud = book.loud.filter((n) => n !== lead && n <= count)
  const quiet = book.first.filter((n) => n !== lead && n <= count && !loud.includes(n))
  for (let i = 1; i <= count; i += 1) if (i !== lead && !loud.includes(i) && !quiet.includes(i)) quiet.push(i)
  const out = [lead]
  const taken = {}
  taken['0,0'] = taken['0,1'] = taken['1,0'] = taken['1,1'] = 2
  for (let r = 0; out.length < count; r += 1) {
    for (let x = 0; x < columns && out.length < count; x += 1) {
      if (taken[`${r},${x}`] === 2) continue
      const near = taken[`${r},${x - 1}`] || taken[`${r - 1},${x - 1}`] || taken[`${r - 1},${x}`] || taken[`${r - 1},${x + 1}`]
      if (!quiet.length || (loud.length && !near)) { out.push(loud.shift()); taken[`${r},${x}`] = 1 } else out.push(quiet.shift())
    }
    if (r > count + 4) break
  }
  return out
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
