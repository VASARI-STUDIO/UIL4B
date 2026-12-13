// The one list of tool groups. The header's Create menu, the home tool index and the
// /tools page all read it, so a group's label, its order and the tools inside it
// can't drift apart. Built from the nav's own Create columns (CREATE_MENU_SPEC in
// toolTree.js), after hidden and unbuilt tools are taken out.
import { NAV_SECTIONS } from './toolTree.js'

// Create columns, flattened to [{ label, tools }]. `exclude` is a list of tool ids to leave out
// (the home showcase demos four of them). Unbuilt (soon) tools never appear; beta tools only with
// `includeBeta`, because they get a line of their own rather than a row. A group left empty is dropped.
// `betaGroup` takes the beta tools out of their columns and returns them as one last group labelled Beta.
export function toolGroups({ exclude = [], includeBeta = false, betaGroup = false } = {}) {
  const create = NAV_SECTIONS.find((s) => s.id === 'create')
  const live = create.columns
    .flat()
    .map((g) => ({
      label: g.label,
      tools: g.tools.filter((t) => !t.soon && !exclude.includes(t.id)),
    }))
  const groups = live
    .map((g) => ({ label: g.label, tools: g.tools.filter((t) => includeBeta || !t.beta) }))
    .filter((g) => g.tools.length)
  if (!betaGroup) return groups
  const beta = live.flatMap((g) => g.tools.filter((t) => t.beta))
  return beta.length ? [...groups.map((g) => ({ ...g, tools: g.tools.filter((t) => !t.beta) })).filter((g) => g.tools.length), { label: 'Beta', beta: true, tools: beta }] : groups
}
