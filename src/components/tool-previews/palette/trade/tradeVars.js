// The Kettlebird Trade paint: sceneVars() plus what an orders screen adds. Pure, so the touches test can run it.
//   The three bar segments are Extra Time (Primary), Home Stretch (Secondary) and Second Wind (Accent), side by
//   side. separateFills moves a segment to a neutral when it reads as the one next to it; the front never moves.
//   --pv-field is the painted Home Stretch: the Secondary, walked toward ink to 3:1 on the page when it is under (dark); --pv-field-sep is its edge on the bar segment.
//   --pv-ok-ink .. --pv-info-ink are the status words, read on the page (not on the canvas the roles were made on).
import { contrastRatio, mixHex } from '../../../../utils/colors.js'
import { brandAsText, canRoles, separateFills } from '../../../../utils/palettePreviewRoles.js'
import { sceneGround, sceneVars } from '../sceneVars.js'

/** The segments as painted, left to right. Each pair is checked against the one on its left. */
export function tradeTouches(roles, extras = []) {
  // Home Stretch is always the Secondary the legend shows (its can fill), so the chart shows it. The 1.5px edge and the
  // page-colour gap (trade.css) part it from Extra Time; only Second Wind moves, against the Secondary it meets.
  const raw = canRoles(roles, extras).cans.find((c) => c.role === 'secondary')?.fill || roles.secondary
  const gold = { id: 'red-gold', back: paintedGold(roles, raw), front: roles.primary }
  const [wind] = separateFills([{ id: 'gold-wind', back: roles.accent, front: gold.back }], roles)
  return [gold, wind]
}

/** Home Stretch as the scene paints it: the can's Secondary fill, lifted to 3:1 on the page when it is under (dark, in practice). */
function paintedGold(roles, raw) { return edgeFor(raw, sceneGround(roles), roles.text) }

/** The fills the scene paints in place of a role's raw colour, for the legend chip: { secondary } when Home Stretch is lifted, else {}. */
export function paintedFills(roles, extras = []) {
  const raw = canRoles(roles, extras).cans.find((c) => c.role === 'secondary')?.fill || roles.secondary
  const lifted = paintedGold(roles, raw)
  return lifted.toLowerCase() === raw.toLowerCase() ? {} : { secondary: lifted }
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
  const fill = gold.back // already lifted by tradeTouches
  return {
    ...sceneVars(roles, extras),
    '--pv-field': fill,
    '--pv-field-sep': edgeFor(fill, ground, roles.text),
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
