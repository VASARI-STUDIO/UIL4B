// The Semantic sheet: one A4 landscape page of the four semantic roles, drawn from the
// design's own ramps. Each role shows its ten steps with the Base step marked, and the
// five measured pairs in light and dark with the result words.
//
// The numbers are not computed here. Rows come from semanticPairs() (utils/semanticRoleModel.js),
// the model the page's Contrast pairs table reads, and are printed with the page's own
// ratio and result words, so the sheet and the table cannot disagree.
//
// Drawn on a canvas rather than rasterised from SVG: a canvas uses the page's loaded
// webfont (Switzer), where an SVG drawn through <img> falls back to system type (the same
// reason as utils/styleGuideRaster.js, whose ops interpreter this reuses). The layout is
// a pure function returning draw ops in design units, so it can be checked without a DOM.
// The sheet is authored at 1754 x 1240 (A4 landscape at 150 dpi) and drawn at 2x, which is
// 3508 x 2480 px, 300 dpi. In those units 1pt is 2.08, so 9pt is 18.75: no text is set
// smaller than FLOOR_PX (20 units, 9.6pt, 40px in the file).
//
// The PDF is the same image in a print-ready HTML page, opened in a print window by the
// export runner (the way the themed documents are): choose Save as PDF there.

import { drawOps } from './styleGuideRaster.js'
import { semanticPairs, GROUNDS, needsFix } from './semanticRoleModel.js'
import { SEMANTIC_STEPS, semanticShades, readSemanticStates } from '../data/semanticPresets.js'
import { rr, STATE_META } from '../components/semantic/config.js'

export const SHEET = Object.freeze({ width: 1754, height: 1240, scale: 2 })
/** The smallest type on the sheet, in design units (9.6pt printed; the brief's floor is 9pt). */
export const FLOOR_PX = 20

// The app's own neutrals (src/styles/global.css: page, ink, muted, border), not pure black or white.
const PAPER = '#F5F5F2'
const INK = '#121418'
const MUTED = '#5C5C66'
const HAIRLINE = '#DAD8CF'
const FACE = 'Switzer, "Switzer Fallback", system-ui, -apple-system, "Segoe UI", sans-serif'
const font = (weight, size) => `${weight} ${size}px ${FACE}`

// The words the page's table prints for a pair result (components/semantic/PairsTable.jsx).
const WORD = { pass: 'Pass AA', large: 'Pass large only', fail: 'Fail' }
const RANK = { pass: 0, large: 1, fail: 2 }

/** One result for a pair across both modes: the worse one, named when the modes differ (as the page does). */
export function resultWord(lightResult, darkResult) {
  if (lightResult === darkResult) return WORD[lightResult]
  const worstDark = RANK[darkResult] > RANK[lightResult]
  return `${WORD[worstDark ? darkResult : lightResult]} in ${worstDark ? 'dark' : 'light'}`
}

/**
 * The sheet's table as plain data: one entry per role with its Base colour and, for a
 * measurable ramp, the five rows { id, label, needs, light, dark, result } where light and
 * dark are the printed ratios ("6.9:1") and the raw ratio is kept in lightRatio, darkRatio.
 */
export function semanticSheetRows(design) {
  const light = semanticPairs(design, 'light')
  const dark = semanticPairs(design, 'dark')
  const shades = semanticShades(design?.states)
  const baseStep = readSemanticStates(design?.states).baseStep
  return light.map((lr, ri) => {
    const dr = dark[ri]
    const rows = lr.measurable
      ? lr.pairs.map((lp, i) => ({
        id: lp.id,
        label: lp.label,
        needs: `${lp.needs}:1`,
        light: rr(lp.ratio),
        dark: rr(dr.pairs[i].ratio),
        lightRatio: lp.ratio,
        darkRatio: dr.pairs[i].ratio,
        result: resultWord(lp.result, dr.pairs[i].result),
        fix: needsFix(lp) || needsFix(dr.pairs[i]),
      }))
      : []
    const fixes = rows.filter((r) => r.fix).length
    return {
      role: lr.role,
      label: STATE_META[lr.role].label,
      intent: STATE_META[lr.role].intent,
      measurable: lr.measurable,
      status: !lr.measurable ? 'Check the hex' : fixes ? `${fixes} to fix` : 'All pass',
      shades: lr.measurable ? shades[lr.role] : [],
      baseStep,
      rows,
    }
  })
}

// ── Layout ──────────────────────────────────────────────────────────────────
const M = 64
const GAP_X = 48
const PANEL_W = (SHEET.width - 2 * M - GAP_X) / 2
const PANEL_H = 436
const GAP_Y = 36
const TOP = 192

/** The sheet as an ordered list of draw ops (rect, strokeRect, line, text), in design units. */
export function buildSemanticSheetLayout(design, { projectName = 'Design System', watermark = false } = {}) {
  const ops = []
  const text = (t, x, y, weight, size, fill, extra = {}) => ops.push({ op: 'text', text: t, x, y, font: font(weight, size), fill, ...extra })
  ops.push({ op: 'rect', x: 0, y: 0, w: SHEET.width, h: SHEET.height, fill: PAPER })

  // Header: the title, the one line that says how to read it, and the project at the right.
  text('Semantic colours', M, 112, 700, 48, INK)
  text(projectName, SHEET.width - M, 112, 600, 28, INK, { align: 'right', maxWidth: 640 })
  text('Four roles, each a ten step ramp with its Base step marked, and the five pairs each one is measured on.', M, 156, 400, 22, MUTED)

  semanticSheetRows(design).forEach((role, i) => {
    const px = M + (i % 2) * (PANEL_W + GAP_X)
    const py = TOP + Math.floor(i / 2) * (PANEL_H + GAP_Y)
    const baseHex = role.shades[SEMANTIC_STEPS.indexOf(role.baseStep)]

    ops.push({ op: 'line', x1: px, y1: py, x2: px + PANEL_W, y2: py, stroke: INK })
    if (baseHex) ops.push({ op: 'rect', x: px, y: py + 24, w: 24, h: 24, radius: 12, fill: baseHex })
    text(role.label, px + 36, py + 46, 700, 30, INK)
    text(role.status, px + PANEL_W, py + 44, 600, 22, INK, { align: 'right' })
    text(role.intent, px, py + 82, 400, 22, MUTED)

    if (!role.measurable) {
      text('Could not measure this ramp. Check the hex.', px, py + 140, 600, 22, INK)
      return
    }

    // The ramp, ten steps, the Base step ringed and named under its number.
    const sw = (PANEL_W - 9 * 4) / 10
    const rampY = py + 104
    role.shades.forEach((hex, s) => {
      const x = px + s * (sw + 4)
      ops.push({ op: 'rect', x, y: rampY, w: sw, h: 52, radius: 4, fill: hex })
      ops.push({ op: 'strokeRect', x: x + 0.5, y: rampY + 0.5, w: sw - 1, h: 51, radius: 4, stroke: HAIRLINE })
      const isBase = SEMANTIC_STEPS[s] === role.baseStep
      if (isBase) ops.push({ op: 'line', x1: x, y1: rampY + 52 + 8, x2: x + sw, y2: rampY + 52 + 8, stroke: INK })
      text(SEMANTIC_STEPS[s], x + sw / 2, rampY + 52 + 34, isBase ? 700 : 400, FLOOR_PX, isBase ? INK : MUTED, { align: 'center' })
      if (isBase) text('Base', x + sw / 2, rampY + 52 + 58, 700, FLOOR_PX, INK, { align: 'center' })
    })

    // The pairs: pair, needs, the light and dark ratios (right-aligned so the decimals line up), the result.
    const head = py + 222
    const cNeeds = 292
    const cLight = 408
    const cDark = 498
    const cRes = 530
    text('Pair', px, head, 600, FLOOR_PX, MUTED)
    text('Needs', px + cNeeds, head, 600, FLOOR_PX, MUTED)
    text('Light', px + cLight, head, 600, FLOOR_PX, MUTED, { align: 'right' })
    text('Dark', px + cDark, head, 600, FLOOR_PX, MUTED, { align: 'right' })
    text('Result', px + cRes, head, 600, FLOOR_PX, MUTED)
    ops.push({ op: 'line', x1: px, y1: head + 12, x2: px + PANEL_W, y2: head + 12, stroke: HAIRLINE })
    role.rows.forEach((r, k) => {
      const y = head + 12 + (k + 1) * 36 - 10
      text(r.label, px, y, 400, FLOOR_PX, INK, { maxWidth: cNeeds - 12 })
      text(r.needs, px + cNeeds, y, 400, FLOOR_PX, MUTED)
      text(r.light, px + cLight, y, 600, FLOOR_PX, INK, { align: 'right' })
      text(r.dark, px + cDark, y, 600, FLOOR_PX, INK, { align: 'right' })
      text(r.result, px + cRes, y, r.fix ? 700 : 400, FLOOR_PX, INK, { maxWidth: PANEL_W - cRes })
      ops.push({ op: 'line', x1: px, y1: head + 12 + (k + 1) * 36, x2: px + PANEL_W, y2: head + 12 + (k + 1) * 36, stroke: HAIRLINE })
    })
  })

  const footY = SHEET.height - 52
  text(`Measured on the page colour: light ${GROUNDS.light}, dark ${GROUNDS.dark}. Text needs 4.5:1; icons, borders and the focus ring need 3:1 (WCAG 2.2).`, M, footY, 400, FLOOR_PX, MUTED)
  // The free-tier credit, placed as on the style guide sheet. The sheet is a Pro file, so the runner passes watermark false.
  if (watermark) text('Made with UIL4B', SHEET.width - M, footY, 400, FLOOR_PX, MUTED, { align: 'right' })
  return ops
}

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

/** Draw the sheet and resolve the PNG Blob: 3508 x 2480 at the default scale. */
export async function renderSemanticSheet(design, { projectName = 'Design System', watermark = false, scale = SHEET.scale } = {}) {
  await loadFaces()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(SHEET.width * scale)
  canvas.height = Math.round(SHEET.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not create a canvas to draw the image.')
  ctx.scale(scale, scale)
  drawOps(ctx, buildSemanticSheetLayout(design, { projectName, watermark }))
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The image could not be encoded.'))), 'image/png')
  })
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
