// The design a project is saved with, built from the working design.
//
// DOM-free and React-free so a unit test can call the real merge instead of a
// copy of it.

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

/** Apply a patch one level deep, the way the working design's updater does. */
export function applyDesignPatch(base, patch) {
  const out = { ...base }
  for (const [key, value] of Object.entries(patch || {})) {
    out[key] = isObj(value) && isObj(base?.[key]) ? { ...base[key], ...value } : value
  }
  return out
}

/**
 * The patch for saving a type system: what the tool shows, defaults included,
 * marked as chosen so a value equal to the blank project's seed still counts.
 * A role the screen does not show is left as the design has it.
 */
export function typeSystemPatch({ heading, body, ...scale }) {
  const fonts = {}
  for (const [slot, font] of Object.entries({ heading, body })) {
    if (font?.family) fonts[slot] = { family: font.family, weight: font.weight, category: font.category || 'sans-serif' }
  }
  const chosen = { 'type-scale': true }
  if (Object.keys(fonts).length) chosen.fonts = true
  return { typeScale: scale, fonts, chosen }
}

/**
 * The design a saved project keeps. `identityName` names the kit in the saved
 * copy for a caller that set the working design's identity in the same event.
 * `patch` is for a caller that has just changed the working design in that
 * event (the design passed in is still the render before it).
 *
 * `source` records which project the working design was opened from. It
 * describes the working copy, not the work, so it never goes inside a saved
 * project.
 */
export function projectSnapshot(base, opts = {}) {
  const named = typeof opts.identityName === 'string'
    ? { ...base, identity: { ...(base?.identity || {}), name: opts.identityName } }
    : base
  const out = applyDesignPatch(named, opts.patch)
  delete out.source
  return out
}
