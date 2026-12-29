// The bridge between the roles the preview derives (palettePreviewRoles.js) and the --pv-* names a
// round 3 scene's CSS reads. `pvVars` keeps the contract the roles tests check; this adds the
// aliases the Kettlebird CSS uses (--pv-ground, --pv-line, --pv-ink), the brand-as-text colour, the
// tint band, the three can fills and the field ink on the deep band.
import { contrastRatio, hexToOklch, mixHex } from '../../../utils/colors.js'
import { brandAsText, canRoles, fieldTint, oklchToHex, pvVars } from '../../../utils/palettePreviewRoles.js'

/** The page colour: in the light set a four-slot palette's Subtle, washed most of the way to white (a hint of the palette, near-white like the mocks), so the page is the
 *  user's own pale rather than a tint of the Primary; otherwise the derived canvas. */
export function sceneGround(roles) {
  const set = roles.mode !== 'dark' && !roles.unset?.includes('subtle') && roles.subtle !== roles.primary
  return set ? mixHex(roles.subtle, '#FFFFFF', 0.88) : roles.canvas
}

/** The deep band: the user's Deep when they gave one, else the Primary pulled toward black. In the dark
 *  set it is the page colour taken a step darker, so the ticker and footer still separate from the page. */
export function deepBand(roles) {
  if (roles.mode === 'dark') {
    const [L, C, H] = hexToOklch(roles.canvas)
    return oklchToHex(Math.max(0, L / 100 - 0.03), C, H)
  }
  return roles.unset?.includes('deep') ? mixHex(roles.primary, '#000000', 0.82) : roles.deep
}

/**
 * @param {object} roles from derivePaletteRoles
 * @param {string[]} [extras] palette colours beyond the five slots
 * @returns {Record<string, string>} custom properties for a scene root
 */
export function sceneVars(roles, extras = []) {
  const deep = deepBand(roles)
  const ground = sceneGround(roles)
  const dark = roles.mode === 'dark'
  const onDeep = dark ? roles.text : (contrastRatio(ground, deep) >= 4.5 ? ground : roles.onDeep)
  const { cans } = canRoles(roles, extras)
  // A logo in the raw Primary, unless it would fade into what it sits on; then the lifted one.
  const mark = (bg) => (contrastRatio(roles.primary, bg) >= 2 ? roles.primary : brandAsText(roles.primary, [bg]).hex)
  const vars = {
    ...pvVars(roles),
    '--pv-mark': mark(ground),
    '--pv-mark-on-deep': mark(deep),
    '--pv-ground': ground,
    '--pv-surface': ground === roles.canvas ? roles.surface : roles.subtle,
    '--pv-field': roles.secondary,
    '--pv-line': roles.border,
    '--pv-ink': roles.text,
    '--pv-deep': deep,
    '--pv-on-deep': onDeep,
    '--pv-primary-text': brandAsText(roles.primary, [ground]).hex,
    '--pv-field-tint': fieldTint(roles, roles.mode),
    // Secondary as a mark on the deep band (ticker stars) when it holds 3:1 there, else the band's own ink.
    '--pv-field-on-deep': contrastRatio(roles.secondary, dark ? roles.surface : deep) >= 3 ? roles.secondary : onDeep,
  }
  for (const c of cans) {
    vars[`--pv-${c.key}`] = c.fill
    vars[`--pv-${c.key}-ink`] = c.ink
  }
  return vars
}

