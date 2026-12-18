// The Low Tide Sessions paint: sceneVars() plus what an A2 poster adds. Pure, so the touches test can run it.
//   --lt-sky / --lt-sky-on   the sky: Secondary, moved to a neutral when it reads as the Primary sun on it
//   --lt-sea / --lt-sea-on   the sea: Deep, moved to a neutral when it reads as the sun's reflection (Primary),
//                            the sky above it or the Accent tide line on it
//   --lt-day                 the day headings on the sea: Secondary when it holds 3:1 there, else the sea's ink
//   --lt-tide                the tide line: Accent when it holds 3:1 on the sea, else walked toward the sea's ink until it does
import { contrastRatio, mixHex } from '../../../../utils/colors.js'
import { inkOnField, sameFamily } from '../../../../utils/palettePreviewRoles.js'
import { deepBand, sceneVars } from '../sceneVars.js'

/** The neutral grounds a fill moves to, in the order separateFills tries them. */
const grounds = (roles) => (roles.mode === 'dark' ? [roles.raised, roles.surface, roles.canvas] : [roles.surface, roles.raised, roles.canvas])

/**
 * `back` as painted against every `front` it meets: itself when it is none of their family, else the first
 * neutral ground that is none of them. `resolved` is false only when no neutral tells apart (the scene is then drawn as is).
 */
export function apartFrom(back, fronts, roles) {
  if (!fronts.some((f) => sameFamily(back, f))) return { back, moved: false, resolved: true }
  const pick = grounds(roles).find((g) => !fronts.some((f) => sameFamily(g, f)))
  return pick ? { back: pick, moved: true, resolved: true } : { back: grounds(roles)[0], moved: true, resolved: false }
}

/** The fills that touch in the poster, as painted, one entry per pair: `back` is on screen, `front` the fill it meets. */
export function lowTideTouches(roles) {
  const sky = apartFrom(roles.secondary, [roles.primary], roles)
  const sea = apartFrom(deepBand(roles), [roles.primary, sky.back, roles.accent], roles)
  return [
    { id: 'sky-sun', ...sky, front: roles.primary },
    { id: 'sea-reflection', ...sea, front: roles.primary },
    { id: 'sea-sky', ...sea, front: sky.back },
    { id: 'sea-tide', ...sea, front: roles.accent },
  ]
}

/** The colour walked toward `ink` until it holds 3:1 on `ground` (a graphic, 1.4.11); itself when it already does. */
function graphicOn(fill, ground, ink) {
  if (contrastRatio(fill, ground) >= 3) return fill
  for (let t = 0.04; t <= 1; t += 0.04) {
    const m = mixHex(fill, ink, t)
    if (contrastRatio(m, ground) >= 3) return m
  }
  return ink
}

/** The paint pieces, worked out once: the sky and sea as painted, their inks, the day heading colour and the tide line. */
export function lowTidePaint(roles) {
  const [sky, sea] = lowTideTouches(roles)
  const inks = { text: roles.text, canvas: roles.canvas }
  const skyOn = inkOnField(sky.back, { ...inks, on: sky.moved ? undefined : roles.onSecondary }).hex
  const seaOn = inkOnField(sea.back, { ...inks, on: sea.moved || deepBand(roles) !== roles.deep ? undefined : roles.onDeep }).hex
  const day = contrastRatio(roles.secondary, sea.back) >= 3 ? roles.secondary : seaOn
  const tide = graphicOn(roles.accent, sea.back, seaOn)
  return { sky: sky.back, skyOn, sea: sea.back, seaOn, day, tide }
}

/** @param {object} roles from derivePaletteRoles @param {string[]} [extras] */
export function lowTideVars(roles, extras = []) {
  const p = lowTidePaint(roles)
  return {
    ...sceneVars(roles, extras),
    '--lt-sky': p.sky,
    '--lt-sky-on': p.skyOn,
    '--lt-sea': p.sea,
    '--lt-sea-on': p.seaOn,
    '--lt-day': p.day,
    '--lt-tide': p.tide,
  }
}

/**
 * What the poster paints in place of a role's raw colour, for the legend chips, and the pair each sits in: Primary is the
 * sun on the sky and the reflection on the sea (the weaker of the two), Secondary the sky with its ink, Accent the tide
 * line on the sea. `against` and `ink` are the opt-in pair names legendFromRoles reads.
 */
export function paintedFills(roles) {
  const p = lowTidePaint(roles)
  const onSky = contrastRatio(roles.primary, p.sky) <= contrastRatio(roles.primary, p.sea)
  return { primary: roles.primary, secondary: p.sky, accent: p.tide, against: { primary: onSky ? p.sky : p.sea, accent: p.sea }, ink: { secondary: p.skyOn } }
}
