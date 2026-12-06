const escapeAttribute = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char])

export function imageHtml(item) {
  const filename = String(item.name).split(/[\\/]/).pop()
  return `<img src="./${escapeAttribute(filename)}" alt="${escapeAttribute(item.decorative ? '' : item.altText)}">`
}
