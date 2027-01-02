// The legend under the stage for a scene painted from roles (not the older `t` tokens): the five
// brand slots, then status, in the shape `legendEntries` gives, with the scene's `where` copy.
// Each chip shows the pair the scene actually sets, not a colour on the page it never sits on:
//   Primary   text: the brand-as-text colour on the page (the lifted one when Primary alone is too pale or dark)
//   Secondary fill: the ink on the tile it fills (Home Stretch)
//   Accent    fill: the ink on the tile it fills (Second Wind)
// Deep and Subtle are surfaces and carry no ratio. The status line reads the same pairs (worstText),
// so a chip and the status can never disagree. The dialog folds what does not fit into "+N more".
import { floorRatio } from '../contrast.js'
import { contrastRatio } from '../../../utils/colors.js'
import { brandAsText, canRoles, inkOnField } from '../../../utils/palettePreviewRoles.js'
import { sceneGround } from './sceneVars.js'

const NAMES = { primary: 'Primary', secondary: 'Secondary', accent: 'Accent', subtle: 'Subtle', deep: 'Deep' }
const TEXT_NEEDS = 4.5

/** The pair the scene sets for a brand colour: its kind ('text' | 'fill'), the colour the scene paints (the lifted text colour, or a can's swapped fill) and the true ratio of that pair. */
function pairFor(roles, key, extras, painted = {}) {
  // Opt-in: a scene that paints a brand colour as a graphic on a ground (a sun on a sky, a tide line on a sea) names that
  // ground in `painted.against[key]`; one that sets its own ink on a fill names it in `painted.ink[key]`. Others are unchanged.
  if (painted[key] && painted.against?.[key]) return { kind: 'graphic', colour: painted[key], ratio: contrastRatio(painted[key], painted.against[key]) }
  if (painted[key] && painted.ink?.[key]) return { kind: 'fill', colour: painted[key], ratio: contrastRatio(painted.ink[key], painted[key]) }
  if (key === 'primary' && painted.primary) return { kind: 'fill', colour: painted.primary, ratio: contrastRatio(roles.onPrimary, painted.primary) }
  if (key === 'primary') { const t = brandAsText(roles.primary, [sceneGround(roles)]); return { kind: 'text', colour: t.hex, ratio: t.ratio } }
  const can = canRoles(roles, extras).cans.find((c) => c.role === key)
  if (painted[key]) { const ink = inkOnField(painted[key], { text: roles.text, canvas: roles.canvas }).hex; return { kind: 'fill', colour: painted[key], ratio: contrastRatio(ink, painted[key]) } }
  return { kind: 'fill', colour: can.fill, ratio: contrastRatio(can.ink, can.fill) }
}

/** @param {object} roles from derivePaletteRoles @param {Record<string, string>} [where] @param {string[]} [extras] @param {Record<string, string>} [painted] fills a scene paints in place of a role's colour (the chip shows these) */
export function legendFromRoles(roles, where = {}, extras = [], painted = {}) {
  const entries = ['primary', 'secondary', 'accent', 'deep', 'subtle'].map((key) => {
    let pair = key === 'primary' || key === 'secondary' || key === 'accent' ? pairFor(roles, key, extras, painted) : null
    // Opt-in: a chip that shows a different colour from the pair the status line reads (a fill, while the text in the same role is lifted).
    const chip = painted.chip?.[key]
    if (pair && chip) pair = { kind: 'graphic', colour: chip.colour, ratio: contrastRatio(chip.colour, chip.against) }
    const colour = pair ? pair.colour : painted[key] || roles[key]
    return {
      key, name: NAMES[key], colour, hex: colour,
      ratio: pair ? `${pair.kind} ${floorRatio(pair.ratio)}:1` : null,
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

/**
 * The weakest of the pairs the scene sets among the brand colours.
 * `sentence` is the status line when it fails ("Primary text 3.9:1", "Text on Secondary 3.1:1").
 */
export function worstText(roles, keys = ['primary', 'secondary', 'accent'], extras = [], painted = {}) {
  const [key, pair] = keys
    .map((k) => [k, pairFor(roles, k, extras, painted)])
    .sort((a, b) => a[1].ratio - b[1].ratio)[0]
  const text = `${floorRatio(pair.ratio)}:1`
  return {
    key, name: NAMES[key], ratio: pair.ratio, text, fails: pair.ratio < TEXT_NEEDS,
    sentence: pair.kind === 'graphic' ? `${NAMES[key]} ${text} as a graphic` : pair.kind === 'text' ? `${NAMES[key]} ${text} as text` : `Text on ${NAMES[key]} ${text}`,
  }
}

/**
 * The plain line for a Primary the scene had to lift to make it readable as text, else null:
 * "Primary is lifted to #1f6f8b for text; as picked it's 2.9:1 on white". The ratio is the Primary as
 * picked on the ground the text sits on (floored to one decimal, like the chips); the ground is named
 * "white" when it is white, else by its hex. The status flag reads the painted pairs, so it still passes.
 * @param {object} roles from derivePaletteRoles @param {{textRoles?: string[]}} [scene] @param {Record<string, string>} [painted]
 */
export function liftNote(roles, scene = {}, painted = {}) {
  if (painted.primary) return null // the scene paints Primary as a fill, never as lifted text
  if (!(scene.textRoles || ['primary']).includes('primary')) return null
  const ground = sceneGround(roles)
  const t = brandAsText(roles.primary, [ground])
  if (!t.adjusted) return null
  const name = ground.toLowerCase() === '#ffffff' ? 'white' : ground.toLowerCase()
  return `Primary is lifted to ${t.hex.toLowerCase()} for text; as picked it's ${floorRatio(contrastRatio(roles.primary, ground))}:1 on ${name}`
}
