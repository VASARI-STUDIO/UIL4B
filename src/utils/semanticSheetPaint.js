// The Semantic sheet, painted in the browser: the server lays the page out (api/_lib/semanticSheetDocument.js) and this draws
// the operations on a canvas, which has the page's loaded faces, then wraps the image for the print window. Client-only.
import { drawOps } from './styleGuideRaster.js'
import { SHEET, buildSemanticSheetLayout } from './semanticSheet.js'
export { SHEET }

// ── Drawing ─────────────────────────────────────────────────────────────────

/** Wait for the app's faces so the canvas does not draw the sheet in a fallback. Never throws. */
async function loadFaces() {
  try {
    if (typeof document === 'undefined' || !document.fonts?.load) return
    await Promise.race([
      Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 20px Switzer`))),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ])
  } catch { /* the stack's fallbacks draw instead */ }
}

/** Draw the sheet's operations (from buildSemanticSheetLayout, here or on the server) and resolve the PNG Blob: 3508 x 2480 at the default scale. */
export async function paintSemanticSheet(ops, { scale = SHEET.scale } = {}) {
  await loadFaces()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(SHEET.width * scale)
  canvas.height = Math.round(SHEET.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not create a canvas to draw the image.')
  ctx.scale(scale, scale)
  drawOps(ctx, ops)
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The image could not be encoded.'))), 'image/png')
  })
}

/** Lay the sheet out and draw it, all here: the locked preview. The export asks the server for the operations. */
export function renderSemanticSheet(design, { projectName = 'Design System', watermark = false, scale = SHEET.scale } = {}) {
  return paintSemanticSheet(buildSemanticSheetLayout(design, { projectName, watermark }), { scale })
}

const dataUrlOf = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = () => reject(new Error('The image could not be read.'))
  reader.readAsDataURL(blob)
})

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * The sheet as a print-ready page: the PNG at A4 landscape with no margin. The policy meta
 * comes first in the head and there is no script, so the print window accepts it (isPrintSafe).
 */
export async function semanticSheetPrintHtml(blob, { title = 'Semantic sheet' } = {}) {
  const src = await dataUrlOf(blob)
  return '<!doctype html><html lang="en"><head>'
    + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">'
    + '<meta charset="utf-8">'
    + `<title>${escapeAttr(title)}</title>`
    + '<style>@page{size:A4 landscape;margin:0}html,body{margin:0;padding:0;background:#F5F5F2}'
    + 'img{display:block;width:297mm;height:210mm}</style>'
    + `</head><body><img src="${src}" alt="Semantic colour sheet: four roles with their ramps and measured contrast pairs"></body></html>`
}
