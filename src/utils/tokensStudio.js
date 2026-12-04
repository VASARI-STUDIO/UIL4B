// Figma Tokens (Tokens Studio) export: the colour tokens as the plugin's single JSON
// file, with three token sets and two themes.
//
//   global   the colours that are the same in both modes (palette, tints, ramps)
//   light    the colours that change with the mode, at their light value
//   dark     the same colours at their dark value
//   $themes  Light (global + light) and Dark (global + dark)
//   $metadata.tokenSetOrder   ["global", "light", "dark"]
//
// Every token is { value, type: "color" }. A value that is another token is a
// reference, {color.success.500}. A token that is also a group (the Base of a role,
// which has its steps below it) is named DEFAULT. Names are the CSS file's with the
// hyphens between groups as dots.
// Pure function over a plain design object.

import { colorEntries, assertUnique, kebabName } from './tokenColors.js'

// color.success + $root -> color.success.DEFAULT
const pathOf = (e) => e.path.map((p) => (p === '$root' ? 'DEFAULT' : p))
const refOf = (e) => `{${pathOf(e).join('.')}}`

function put(set, e, value) {
  let node = set
  const segs = pathOf(e)
  segs.slice(0, -1).forEach((seg) => { node = (node[seg] ??= {}) })
  node[segs[segs.length - 1]] = { value, type: 'color' }
}

/**
 * The document as a string. `scope` 'semantic' keeps the semantic colours and
 * interface roles. The file has no place for a credit line, so `watermark` is not read.
 */
export function buildTokensStudio(design, { scope = 'system' } = {}) {
  const entries = colorEntries(design, { scope })
  assertUnique(entries, kebabName, 'tokens studio')
  // The key a reference points at is the target's own path, DEFAULT for a Base.
  const byKey = new Map(entries.map((e) => [e.key, e]))
  const target = (key) => {
    const t = byKey.get(key)
    return t ? refOf(t) : null
  }
  const sets = { global: {}, light: {}, dark: {} }
  for (const e of entries) {
    if (!e.hasDark) {
      put(sets.global, e, (e.lightAlias && target(e.lightAlias)) || e.light)
    } else {
      put(sets.light, e, (e.lightAlias && target(e.lightAlias)) || e.light)
      put(sets.dark, e, (e.darkAlias && target(e.darkAlias)) || e.dark)
    }
  }
  const doc = {
    global: sets.global,
    light: sets.light,
    dark: sets.dark,
    $themes: [
      { id: 'light', name: 'Light', selectedTokenSets: { global: 'enabled', light: 'enabled', dark: 'disabled' } },
      { id: 'dark', name: 'Dark', selectedTokenSets: { global: 'enabled', light: 'disabled', dark: 'enabled' } },
    ],
    $metadata: { tokenSetOrder: ['global', 'light', 'dark'] },
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}
