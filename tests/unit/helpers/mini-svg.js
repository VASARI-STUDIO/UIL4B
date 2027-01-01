// A small SVG tree for unit tests: enough of the DOM for src/utils/iconBake.js to read and edit
// pack markup without a browser. `markup(svg)` writes the tree back; attributes keep their order.
class El {
  constructor(name, parent) {
    this.localName = name
    this.nodeType = 1
    this.parentNode = parent
    this.attrs = new Map()
    this.children = []
  }

  getAttribute(n) { return this.attrs.has(n) ? this.attrs.get(n) : null }
  setAttribute(n, v) { this.attrs.set(n, String(v)) }
  removeAttribute(n) { this.attrs.delete(n) }
  remove() { this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null }

  querySelectorAll() { return this.children.flatMap((c) => [c, ...c.querySelectorAll()]) }

  cloneNode() {
    const copy = new El(this.localName, null)
    copy.attrs = new Map(this.attrs)
    copy.children = this.children.map((c) => { const k = c.cloneNode(); k.parentNode = copy; return k })
    return copy
  }

  get nextSibling() { return this.parentNode?.children[this.parentNode.children.indexOf(this) + 1] || null }

  insertBefore(el, before) {
    el.parentNode = this
    const at = before ? this.children.indexOf(before) : this.children.length
    this.children.splice(at, 0, el)
    return el
  }
}

/** Parse one <svg> string (elements and attributes only) and return its root. */
export function parseSvg(text) {
  let root = null
  let at = null
  for (const [, close, name, attrs, self] of text.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (close) { at = at.parentNode; continue }
    const el = new El(name, at)
    for (const [, n, v] of attrs.matchAll(/([\w:-]+)="([^"]*)"/g)) el.setAttribute(n, v)
    if (at) at.children.push(el)
    else root = el
    if (!self) at = el
  }
  return root
}

/** The tree as text. */
export function markup(el) {
  const attrs = [...el.attrs].map(([n, v]) => ` ${n}="${v}"`).join('')
  return el.children.length
    ? `<${el.localName}${attrs}>${el.children.map(markup).join('')}</${el.localName}>`
    : `<${el.localName}${attrs}/>`
}
