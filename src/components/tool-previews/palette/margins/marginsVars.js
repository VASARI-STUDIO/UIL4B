// The Margins Books paint: sceneVars() plus what a 1080 by 1350 social post adds. Pure, so the touches test can run it.
//   --mg-bg / --mg-bg-on / --mg-bg-muted   the post's field: Secondary, moved to a neutral when it reads as the Primary cover on it;
//                                          the muted line is the field's ink mixed toward the field, kept at 4.5:1
//   --mg-cover / --mg-cover-on             the book cover: Primary, moved to a neutral when it reads as the Accent horizon on it
//   --mg-horizon                           the year line and ticks: Accent when it holds 3:1 on the cover, else the cover's own ink
//   --mg-strip-muted                       the foot strip's quiet line, kept at 4.5:1 on the page colour the strip uses
import { contrastRatio, mixHex } from '../../../../utils/colors.js'
import { inkOnField } from '../../../../utils/palettePreviewRoles.js'
import { sceneGround, sceneVars } from '../sceneVars.js'
import { apartFrom } from '../lowtide/lowtideVars.js'

/** The fills that touch in the post, as painted, one entry per pair: `back` is on screen, `front` the fill it meets. */
export function marginsTouches(roles) {
  return [
    { id: 'field-cover', ...apartFrom(roles.secondary, [roles.primary], roles), front: roles.primary },
    { id: 'cover-horizon', ...apartFrom(roles.primary, [roles.accent], roles), front: roles.accent },
  ]
}

/** The ink mixed toward the field in steps while it stays at 4.5:1; the ink itself when the first step is already under. */
function mutedOn(ink, field) {
  let out = ink
  for (let t = 0.04; t < 0.6; t += 0.04) {
    const c = mixHex(ink, field, t)
    if (contrastRatio(c, field) < 4.5) break
    out = c
  }
  return out
}

/** The paint pieces, worked out once. */
export function marginsPaint(roles) {
  const [field, cover] = marginsTouches(roles)
  const inks = { text: roles.text, canvas: roles.canvas }
  const bgOn = inkOnField(field.back, { ...inks, on: field.moved ? undefined : roles.onSecondary }).hex
  const coverOn = inkOnField(cover.back, { ...inks, on: cover.moved ? undefined : roles.onPrimary }).hex
  const ground = sceneGround(roles)
  let strip = roles.muted
  for (let t = 0.1; contrastRatio(strip, ground) < 4.5 && t <= 1; t += 0.1) strip = mixHex(roles.muted, roles.text, t)
  return {
    bg: field.back,
    bgOn,
    bgMuted: mutedOn(bgOn, field.back),
    cover: cover.back,
    coverOn,
    horizon: contrastRatio(roles.accent, cover.back) >= 3 ? roles.accent : coverOn,
    stripMuted: strip,
  }
}

/** @param {object} roles from derivePaletteRoles @param {string[]} [extras] */
export function marginsVars(roles, extras = []) {
  const p = marginsPaint(roles)
  return {
    ...sceneVars(roles, extras),
    '--mg-bg': p.bg,
    '--mg-bg-on': p.bgOn,
    '--mg-bg-muted': p.bgMuted,
    '--mg-cover': p.cover,
    '--mg-cover-on': p.coverOn,
    '--mg-horizon': p.horizon,
    '--mg-strip-muted': p.stripMuted,
  }
}

/** What the post paints in place of a role's raw colour, for the legend chips: the field (Secondary) with its ink, and the year line (Accent) on the cover. */
export function paintedFills(roles) {
  const p = marginsPaint(roles)
  return { secondary: p.bg, accent: p.horizon, against: { accent: p.cover }, ink: { secondary: p.bgOn }, chip: { primary: { colour: p.cover, against: p.bg } } }
}
