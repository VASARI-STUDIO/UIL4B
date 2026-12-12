// The Export menu's page wall, as numbers. A kit's book is one script-free document in one sandboxed frame; this returns the CSS the
// menu adds to that document so each `section.pg[data-n]` sits where the wall wants it (scaled, never re-flowed), and the boxes the
// menu lays real buttons over. Pure: no DOM, same answer for the same input.
//
//   wallLayout({ count, size, columns, width, order, lead, one, gap, pad, peek })
//     count    pages in the book
//     size     { w, h } of one page in CSS px (src/config/exportKitMenu.js KIT_SHAPES)
//     columns  whole columns across the stage (the menu's cols(): 2 on a phone, 3 or 4 on wider screens)
//     width    the stage's width in px
//     order    page numbers (from 1) in the order they are dealt; the first is the lead. Pages missing from it follow in book order.
//     lead     the big page's number. It is moved to the front and drawn two columns by two rows wide.
//     one      a page number, or [left, right] for a spread: that page(s) alone, as large as the width allows (the wall is not drawn)
//     gap, pad, peek   12, 24 and .42: the gap between pages, the space at the left, and how much of the column past the last
//              whole one shows (a hint that the wall goes on). peek 0 draws exactly `columns` columns with `pad` on both sides.
//   -> { css, height, boxes: [{ n, x, y, w, h }] }  boxes are in page order of the wall (lead first); a page with no box is hidden.

const finite = (v, fallback) => (Number.isFinite(v) ? v : fallback)
const r2 = (v) => Math.round(v * 100) / 100

function plan({ count, size, columns, width, order, lead, one, gap, pad, peek }) {
  const ratio = size.h / size.w
  const boxes = []
  if (one !== undefined && one !== null && one !== 0) {
    const pages = (Array.isArray(one) ? one : [one]).filter((n) => Number.isInteger(n) && n >= 1 && n <= count).slice(0, 2)
    if (pages.length) {
      const w = (width - 2 * pad - (pages.length - 1) * gap) / pages.length
      pages.forEach((n, i) => boxes.push({ n, x: pad + i * (w + gap), y: 0, w, h: w * ratio }))
      return { boxes, height: w * ratio, top: 0, bottom: 0 }
    }
  }
  const n = Math.max(1, Math.floor(columns))
  const drawn = peek > 0 ? n + 1 : n
  const cell = peek > 0 ? (width - pad - n * gap) / (n + peek) : (width - 2 * pad - (n - 1) * gap) / n
  const seen = new Set()
  const dealt = []
  const push = (k) => { if (Number.isInteger(k) && k >= 1 && k <= count && !seen.has(k)) { seen.add(k); dealt.push(k) } }
  push(lead)
  ;(Array.isArray(order) ? order : []).forEach(push)
  for (let k = 1; k <= count; k++) push(k)
  const big = drawn >= 2 && dealt.length > 0 && lead === dealt[0]
  const taken = new Set()
  let row = 0, col = 0
  let rows = 0
  dealt.forEach((k, i) => {
    const span = i === 0 && big ? 2 : 1
    // the next free cell, row by row, as a CSS grid with automatic placement fills it
    for (;;) {
      if (col + span > drawn) { col = 0; row++; continue }
      let free = true
      for (let a = 0; a < span && free; a++) for (let b = 0; b < span; b++) if (taken.has(`${row + a},${col + b}`)) free = false
      if (free) break
      col++
    }
    for (let a = 0; a < span; a++) for (let b = 0; b < span; b++) taken.add(`${row + a},${col + b}`)
    const w = span * cell + (span - 1) * gap
    boxes.push({ n: k, x: pad + col * (cell + gap), y: 4 + row * (cell * ratio + gap), w, h: w * ratio })
    rows = Math.max(rows, row + span)
    col += span
  })
  const height = 4 + rows * cell * ratio + Math.max(0, rows - 1) * gap + 24
  return { boxes, height, top: 4, bottom: 24 }
}

export function wallLayout(input) {
  const size = input?.size
  const count = Math.floor(finite(input?.count, 0))
  const width = finite(input?.width, 0)
  if (!size || !(size.w > 0) || !(size.h > 0) || count < 1 || !(width > 0)) return { css: '', height: 0, boxes: [] }
  const opts = {
    count, size, width,
    columns: finite(input.columns, 2), order: input.order, lead: input.lead, one: input.one,
    gap: finite(input.gap, 12), pad: finite(input.pad, 24), peek: finite(input.peek, 0.42),
  }
  const { boxes, height } = plan(opts)
  const rounded = boxes.map((b) => ({ n: b.n, x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h) }))
  const shown = new Set(rounded.map((b) => b.n))
  const out = [
    'html,html body{margin:0;padding:0;background:transparent;display:block;gap:0}',
    `html body{position:relative;width:${r2(width)}px;height:${r2(height)}px;overflow:hidden}`,
    'html body section.pg{position:absolute;margin:0;transform-origin:0 0;break-after:auto}',
  ]
  for (let k = 1; k <= count; k++) {
    const b = rounded.find((x) => x.n === k)
    out.push(b
      ? `html body section.pg[data-n="${k}"]{left:${b.x}px;top:${b.y}px;transform:scale(${Math.round((b.w / size.w) * 100000) / 100000})}`
      : `html body section.pg[data-n="${k}"]{display:none}`)
  }
  return { css: out.join('\n'), height: r2(height), boxes: rounded.filter((b) => shown.has(b.n)) }
}
