// A readable name for an icon slug: "arrow-up-right" becomes "Arrow up right".

export function iconLabel(slug) {
  const words = String(slug || '').replace(/[-_]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}

/**
 * Labels for the icons of one group. A trailing variant number ("undo-2") is dropped, unless
 * the group also holds the plain name ("undo"), where the number is what tells them apart.
 * @param {string[]} slugs
 * @returns {Map<string, string>} slug to label
 */
export function groupIconLabels(slugs) {
  const all = new Set(slugs)
  const labels = new Map()
  for (const slug of slugs) {
    const stem = String(slug || '').replace(/-\d+$/, '')
    labels.set(slug, stem !== slug && stem && !all.has(stem) ? iconLabel(stem) : iconLabel(slug))
  }
  return labels
}
