// The legend under the stage for a scene painted from roles (not the older `t` tokens): the five
// brand slots, then status, in the shape `legendEntries` gives, with the scene's `where` copy.
// Ratios are each colour as text on the page colour. The dialog folds what does not fit into "+N more".
import { floorRatio } from '../contrast.js'
import { contrastRatio } from '../../../utils/colors.js'
import { sceneGround } from './sceneVars.js'

const NAMES = { primary: 'Primary', secondary: 'Secondary', accent: 'Accent', subtle: 'Subtle', deep: 'Deep' }
const TEXT_NEEDS = 4.5

/** @param {object} roles from derivePaletteRoles @param {Record<string, string>} [where] */
export function legendFromRoles(roles, where = {}) {
  const entries = ['primary', 'secondary', 'accent', 'deep', 'subtle'].map((key) => {
    const colour = roles[key]
    const asText = key === 'primary' || key === 'secondary' || key === 'accent'
    return {
      key, name: NAMES[key], colour, hex: colour,
      ratio: asText ? `${floorRatio(contrastRatio(colour, sceneGround(roles)))}:1` : null,
      where: where[key],
    }
  })
  entries.push({
    key: 'status', name: 'Status, 3', tagName: 'Status',
    swatch: `conic-gradient(${roles.success.fill} 0 33%, ${roles.warning.fill} 0 66%, ${roles.error.fill} 0)`,
    where: where.status,
  })
  return entries
}

/** The brand colour that reads worst as text on the page colour, among the three that carry it. */
export function worstText(roles, keys = ['primary', 'secondary', 'accent']) {
  const [key, ratio] = keys
    .map((k) => [k, contrastRatio(roles[k], sceneGround(roles))])
    .sort((a, b) => a[1] - b[1])[0]
  return { key, name: NAMES[key], ratio, text: `${floorRatio(ratio)}:1`, fails: ratio < TEXT_NEEDS }
}
