// The Tidemark House paint: sceneVars() plus the three things this scene adds. Pure, so the touches test can run it.
//   --pv-field-tint   the Slow days band: Secondary as a tint, moved to a neutral when it reads as the Deep band under it
//   --pv-deep-ink     the text on that band (inkOnField picks the one that clears 4.5:1)
//   --pv-accent-text  Accent as text (the room price lines), lifted until it reads on the page
//   --pv-go           the "Check availability" button's fill, moved to a neutral when it reads as the Primary bar
import { brandAsText, fieldTint, inkOnField, separateFills } from '../../../../utils/palettePreviewRoles.js'
import { deepBand, sceneGround, sceneVars } from '../sceneVars.js'

/** The pairs of fills that touch in the scene, as painted: `back` is what is on screen, `front` the fill it meets. */
export function tidemarkTouches(roles) {
  const ground = sceneGround(roles)
  const [slow] = separateFills([{ id: 'slow-close', back: fieldTint(roles), front: deepBand(roles) }], roles)
  const [go] = separateFills([{ id: 'go-booking', back: ground, front: roles.primary }], roles)
  return [slow, go]
}

/** @param {object} roles from derivePaletteRoles @param {string[]} [extras] */
export function tidemarkVars(roles, extras = []) {
  const ground = sceneGround(roles)
  const [slow, go] = tidemarkTouches(roles)
  return {
    ...sceneVars(roles, extras),
    '--pv-field-tint': slow.back,
    '--pv-deep-ink': inkOnField(slow.back, { text: roles.text, canvas: roles.canvas }).hex,
    '--pv-accent-text': brandAsText(roles.accent, [ground]).hex,
    '--pv-go': go.back,
    '--pv-go-ink': inkOnField(go.back, { text: roles.text, canvas: roles.canvas }).hex,
  }
}

/** What the scene paints for Primary: the raw colour as the booking bar fill (it sets no Primary text), so the legend chip and the lift note read the bar. */
export function paintedFills(roles) {
  return { primary: roles.primary }
}
