// A readable name for an icon slug: "arrow-up-right" becomes "Arrow up right".

export function iconLabel(slug) {
  const words = String(slug || '').replace(/[-_]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}
