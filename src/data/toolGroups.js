// The one list of tool groups. The header's Create menu, the home tool index and the
// /tools page all read it, so a group's label, its order and the tools inside it
// can't drift apart. Built from the nav's own Create columns (CREATE_MENU_SPEC in
// toolTree.js), after hidden and unbuilt tools are taken out.
import { NAV_SECTIONS } from './toolTree.js'

// Create columns, flattened to [{ label, tools }]. `exclude` is a list of tool ids to leave out
// (the home showcase demos four of them). Unbuilt (soon) tools never appear; beta tools only with
// `includeBeta`, because they get a line of their own rather than a row. A group left empty is dropped.
export function toolGroups({ exclude = [], includeBeta = false } = {}) {
  const create = NAV_SECTIONS.find((s) => s.id === 'create')
  return create.columns
    .flat()
    .map((g) => ({
      label: g.label,
      tools: g.tools.filter((t) => !t.soon && (includeBeta || !t.beta) && !exclude.includes(t.id)),
    }))
    .filter((g) => g.tools.length)
}
