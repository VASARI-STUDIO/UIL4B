// The Kettlebird Trade paint: sceneVars() plus what an orders screen adds. Pure, so the touches test can run it.
//   The three bar segments are Red Shift (Primary), Gold Hour (Secondary) and Second Wind (Accent), side by
//   side. separateFills moves a segment to a neutral when it reads as the one next to it; the front never moves.
//   --pv-field is the painted Gold Hour; --pv-field-sep is the edge that carries its 3:1 boundary against the page.
//   --pv-ok-ink .. --pv-info-ink are the status words, read on the page (not on the canvas the roles were made on).
import { contrastRatio, mixHex } from '../../../../utils/colors.js'
import { brandAsText, canRoles, separateFills } from '../../../../utils/palettePreviewRoles.js'
import { sceneGround, sceneVars } from '../sceneVars.js'

/** The segments as painted, left to right. Each pair is checked against the one on its left. */
export function tradeTouches(roles, extras = []) {
  // Gold Hour is always the Secondary the legend shows (its can fill), so the chart shows it. The 1.5px edge and the
  // page-colour gap (trade.css) part it from Red Shift; only Second Wind moves, against the Secondary it meets.
  const gold = { id: 'red-gold', back: canRoles(roles, extras).cans.find((c) => c.role === 'secondary')?.fill || roles.secondary, front: roles.primary }
  const [wind] = separateFills([{ id: 'gold-wind', back: roles.accent, front: gold.back }], roles)
  return [gold, wind]
}

/** The colour walked toward the ink until it holds 3:1 on the page; itself when it already does. */
function edgeFor(fill, ground, ink) {
  if (contrastRatio(fill, ground) >= 3) return fill
  for (let t = 0.04; t <= 1; t += 0.04) {
    const m = mixHex(fill, ink, t)
    if (contrastRatio(m, ground) >= 3) return m
  }
  return ink
}

/** @param {object} roles from derivePaletteRoles @param {string[]} [extras] */
export function tradeVars(roles, extras = []) {
  const ground = sceneGround(roles)
  const [gold, wind] = tradeTouches(roles, extras)
  const word = (c) => brandAsText(c, [ground]).hex
  return {
    ...sceneVars(roles, extras),
    '--pv-field': gold.back,
    '--pv-field-sep': edgeFor(gold.back, ground, roles.text),
    // Dots and the key are solid fills; a 1px outer ring (the fill walked toward ink to 3:1) shows only when the fill is under 3:1 on the page.
    '--pv-field-ring': contrastRatio(gold.back, ground) >= 3 ? 'transparent' : edgeFor(gold.back, ground, roles.text),
    '--pv-accent': wind.back,
    '--pv-raised': roles.raised,
    // The sidebar sits on the page-surface step; Subtle is kept for the active row only.
    '--pv-side': roles.surface,
    '--pv-active': ground === roles.canvas ? roles.canvas : roles.subtle,
    '--pv-ok-ink': word(roles.success.fill),
    '--pv-warn-ink': word(roles.warning.fill),
    '--pv-err-ink': word(roles.error.fill),
    '--pv-info-ink': word(roles.info.fill),
  }
}
