// What the Semantic Colour page offers: the named starting sets, the four roles'
// labels and cues, the hue chips and the Source list. The ramps themselves live in
// data/semanticPresets.js, which the token export reads too.
import { SEMANTIC_ROLES as ROLE_IDS, SEMANTIC_STEPS as STATE_LABELS, STATE_PRESETS, INFO_PURPLE } from '../../data/semanticPresets.js'
import { roleHueArcs } from '../../utils/colors.js'

export { ROLE_IDS, STATE_LABELS }

// `purple` is the index into INFO_PURPLE each set uses when Information is
// set to purple, so a set keeps its character in either family.
export const STATE_BUNDLES = [
  { name: 'Balanced', config: { success: 1, warning: 0, error: 0, info: 0 }, purple: 0 },
  { name: 'Material', config: { success: 4, warning: 4, error: 4, info: 4 }, purple: 4 },
  { name: 'Vivid', config: { success: 0, warning: 2, error: 1, info: 2 }, purple: 2 },
  { name: 'Cool', config: { success: 2, warning: 1, error: 2, info: 1 }, purple: 0 },
  { name: 'Warm', config: { success: 1, warning: 0, error: 0, info: 2 }, purple: 2 },
  { name: 'Apple', config: { success: 3, warning: 3, error: 3, info: 3 }, purple: 3 },
  { name: 'Tailwind', config: { success: 5, warning: 5, error: 5, info: 5 }, purple: 5 },
]

// The cue is the NON-COLOUR half of each role (WCAG 1.4.1).
export const STATE_META = {
  success: { label: 'Success', cue: '✓', intent: 'Completed, connected or ready' },
  warning: { label: 'Warning', cue: '!', intent: 'Needs attention before continuing' },
  error: { label: 'Error', cue: '×', intent: 'Failed, destructive or blocked' },
  info: { label: 'Information', cue: 'i', intent: 'Context, or work that is underway' },
}

// Reference "500" per role from the Balanced set: the seed for each role's custom hue arc.
const STATE_REF_HEX = Object.fromEntries(
  Object.entries(STATE_BUNDLES[0].config).map(([role, idx]) => [role, STATE_PRESETS[role][idx].shades[5]])
)
export const ROLE_ARCS = roleHueArcs(STATE_REF_HEX)
export { STATE_REF_HEX }

// The preset list a role offers: Information's depends on its hue family.
export const presetsFor = (state, infoHue) => (state === 'info' && infoHue === 'purple' ? INFO_PURPLE : STATE_PRESETS[state])

// One row of hue chips per role. `sel` is the index into the role's preset list;
// Information's chips also say which family they sit in.
export const HUE_CHIPS = {
  success: [{ name: 'Green', sel: 1 }, { name: 'Teal', sel: 2 }, { name: 'Emerald', sel: 0 }],
  warning: [{ name: 'Amber', sel: 0 }, { name: 'Orange', sel: 2 }, { name: 'Yellow', sel: 1 }],
  error: [{ name: 'Red', sel: 0 }, { name: 'Rose', sel: 1 }, { name: 'Pink', sel: 2 }],
  info: [{ name: 'Blue', sel: 0, hue: 'blue' }, { name: 'Purple', sel: 1, hue: 'purple' }, { name: 'Sky', sel: 1, hue: 'blue' }, { name: 'Indigo', sel: 2, hue: 'blue' }],
}

// Source: the three outside systems, at their preset index. Custom is a hue of your own.
export const SOURCES = [{ name: 'Apple', sel: 3 }, { name: 'Material', sel: 4 }, { name: 'Tailwind', sel: 5 }]

export const SCENES = [
  { id: 'orders', label: 'Orders' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'status', label: 'Status page' },
  { id: 'states', label: 'States' },
]

export const INTRO = 'Pick your success, warning, error and information colours, then check each one on real components in light and dark.'
export const BASE_HINT = 'The step each role exports as its plain name, for example'

/** A ratio to one decimal, as printed everywhere: `6.9:1`. */
export const rr = (v) => `${(Math.floor(v * 10 + 1e-9) / 10).toFixed(1)}:1`
