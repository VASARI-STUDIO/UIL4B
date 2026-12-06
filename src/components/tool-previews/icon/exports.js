import { sanitiseSvgInline } from '../../../utils/svgSanitise.js'

// The existing code action accepts this JSX form of its final edited still.
// Sanitising first gives canonical quoted attributes and no executable content.
export function iconJsx(svg) {
  const clean = sanitiseSvgInline(svg)
  if (!clean) throw new Error('SVG is unavailable')
  return clean.svg.replace(/<[^>]+>/g, tag => tag.replace(/\s([\w:-]+)=/g, (all, name) => {
    if (name.startsWith('aria-') || name.startsWith('data-')) return all
    const jsxName = name.replace(/[-:]([a-z])/g, (_, letter) => letter.toUpperCase())
    return ` ${jsxName}=`
  })).replace(/>([^<]*)</g, (_, text) => `>${text.replaceAll('{', '&#123;').replaceAll('}', '&#125;')}<`)
}

// An image document cannot inherit currentColor from the surrounding page.
// Resolve only that inherited ink for display, retaining explicit artwork colours.
export function iconPreviewSvg(svg, ink) {
  const clean = sanitiseSvgInline(svg)
  if (!clean) return ''
  return clean.svg.replace(/<svg\b([^>]*)>/, (tag, attributes) => {
    if (/\scolor=/.test(attributes) || !/^#[0-9a-f]{6}$/i.test(ink)) return tag
    return `<svg${attributes} color="${ink}">`
  })
}
