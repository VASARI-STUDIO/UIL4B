// The palette card: one 1200 × 630 PNG with a column for each colour and its code, drawn in the browser. It asks the server for nothing,
// so it needs no account and still works when the pages can't be drawn. The free file carries a small credit; Pro's doesn't.
import { textColorForBg } from './colors.js'

export const PALETTE_CARD = Object.freeze({ width: 1200, height: 630 })
export const CARD_CREDIT = 'Made with UI L4B'
const CODE_SIZE = 26
const CODE_GAP = 12

/** The size every code is set at: 26px, or smaller when the widest code would run into the next column. */
export const codeSize = (columnWidth, widestCode) => Math.min(CODE_SIZE, Math.floor((CODE_SIZE * Math.max(0, columnWidth - CODE_GAP)) / Math.max(1, widestCode)))

/** The card as a PNG blob, or null when the browser can't make one. `scale` draws it larger, for a sharp preview. */
export async function drawPaletteCard(colours, { credit = true, scale = 1 } = {}) {
  if (!colours?.length) return null
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'system-ui, sans-serif'
  const codes = colours.map((c) => String(c).toUpperCase())
  // A canvas doesn't wait for a web font, so it is loaded first. If it can't be, the next family in the list is used.
  try { await Promise.all([document.fonts.load(`600 ${CODE_SIZE}px ${family}`), document.fonts.load(`700 22px ${family}`)]) } catch { /* drawn in the next family */ }
  const { width, height } = PALETTE_CARD
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  const g = canvas.getContext('2d')
  if (!g) return null
  g.scale(scale, scale)
  const column = width / codes.length
  g.font = `600 ${CODE_SIZE}px ${family}`
  const size = codeSize(column, Math.max(...codes.map((c) => g.measureText(c).width)))
  codes.forEach((code, i) => {
    g.fillStyle = code
    g.fillRect(Math.floor(i * column), 0, Math.ceil(column) + 1, height)
    g.fillStyle = textColorForBg(code)
    g.font = `600 ${size}px ${family}`
    g.textAlign = 'center'
    g.fillText(code, i * column + column / 2, height - 42)
  })
  if (credit) {
    g.font = `700 22px ${family}`
    const w = g.measureText(CARD_CREDIT).width + 28, h = 34, x = width - 22 - w, y = 22
    g.fillStyle = 'rgba(0,0,0,.5)'
    g.beginPath()
    if (g.roundRect) g.roundRect(x, y, w, h, 10)
    else g.rect(x, y, w, h)
    g.fill()
    g.fillStyle = '#FFFFFF'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(CARD_CREDIT, x + 14, y + h / 2 + 1)
  }
  return new Promise((done) => { canvas.toBlob((blob) => done(blob), 'image/png') })
}
