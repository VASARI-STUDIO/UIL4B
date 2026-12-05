// Whether the group's stroke-weight control applies, decided by the one capability model
// (iconCapabilities.js) instead of a list of packs.
//
// The group view rewrites every stroke-width to one weight, so the control is worth showing when
// at least one icon in the group is drawn with lines. An icon whose artwork has not arrived is
// judged by its pack (likelyKind), the same stand-in the icon editor holds room with, so the
// toolbar does not change shape when the glyphs land.
import { iconCapabilities, likelyKind } from './iconCapabilities.js'
import { groupIconSvg } from './iconGroupSvg.js'
import { parseIconRef } from '../data/iconGroups.js'

/**
 * @param refs     the group's icons as 'pack:name'
 * @param glyphOf  ref -> { body, width, height } or null (glyphFor in iconGroupGlyphs.js)
 */
export function groupStrokable(refs, glyphOf) {
  return (refs || []).some((ref) => {
    const { pack, name } = parseIconRef(ref)
    const icon = { pack, name, cdn: true }
    const glyph = glyphOf(ref)
    if (!glyph) return likelyKind(icon) === 'stroke'
    return iconCapabilities(icon, groupIconSvg(glyph)).stroke.show
  })
}
