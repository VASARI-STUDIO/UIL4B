// A print document's pages as PNG images in one zip, drawn in the browser. The document is the server's script-free print HTML (every
// page is a `section.pg`, fonts are data URLs). It is laid out in a hidden sandboxed frame with no script, each page is serialised into an
// SVG <foreignObject> with the document's own styles, drawn on a canvas at `scale`, and encoded. Nothing is fetched.
//
// A browser that taints the canvas for a foreignObject (Safari) throws a SecurityError on encoding; that, or an image that will not
// load, becomes a PagesRasterError whose message tells the person to use the PDF or HTML option. It is never a silent failure.

export const PAGES_RASTER_FALLBACK = 'This browser can’t save the pages as images. Use the PDF or HTML option instead.'

export class PagesRasterError extends Error {
  constructor(message = PAGES_RASTER_FALLBACK) {
    super(message)
    this.name = 'PagesRasterError'
  }
}

/** `page-01.png` from (0, 34): the number is padded to two digits, or to the width of the total when that is wider. */
export const pageFileName = (index, total = 0) => `page-${String(index + 1).padStart(Math.max(2, String(total).length), '0')}.png`

const escapeXml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** One page as a standalone SVG: the document's CSS, then the page's own XHTML markup, at the page's size. */
export function pageSvg({ css, markup, width, height }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden">`
    + `<style>${escapeXml(css)}</style>${markup}</div></foreignObject></svg>`
}

const loadImage = (url) => new Promise((resolve, reject) => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = () => reject(new PagesRasterError())
  img.src = url
})

// The document laid out in a hidden frame with no script permission, so the page's own styles and fonts apply and it can be measured.
function openFrame(html) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-same-origin')
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:1400px;height:900px;border:0;visibility:hidden'
    frame.onload = () => resolve(frame)
    frame.onerror = () => reject(new PagesRasterError('The pages couldn’t be drawn. Try the PDF or HTML option instead.'))
    frame.srcdoc = html
    document.body.appendChild(frame)
  })
}

/**
 * Every `section.pg` of the print document as { name, blob } PNGs, in order, at `scale` times the page's CSS size.
 * Fonts are waited for before the first page is drawn. An aborted `signal` stops the drawing between pages.
 */
export async function renderPagePngs(html, { scale = 2, signal } = {}) {
  const frame = await openFrame(html)
  try {
    const doc = frame.contentDocument
    if (!doc) throw new PagesRasterError()
    await doc.fonts?.ready
    const sections = [...doc.querySelectorAll('section.pg')]
    if (!sections.length) throw new PagesRasterError('The pages couldn’t be drawn. Try the PDF or HTML option instead.')
    const css = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n')
    const serialiser = new XMLSerializer()
    const canvas = document.createElement('canvas')
    const out = []
    for (let i = 0; i < sections.length; i += 1) {
      signal?.throwIfAborted()
      const box = sections[i].getBoundingClientRect()
      const width = Math.round(box.width)
      const height = Math.round(box.height)
      if (!width || !height) throw new PagesRasterError('The pages couldn’t be drawn. Try the PDF or HTML option instead.')
      const svg = pageSvg({ css, markup: serialiser.serializeToString(sections[i]), width, height })
      // a data: URL, not a blob: one: Chromium taints the canvas for an SVG with foreignObject loaded from a blob, and toBlob then throws
      const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      const img = await loadImage(url)
      await img.decode?.().catch(() => {})
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new PagesRasterError()
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise((resolve, reject) => {
        try { canvas.toBlob((b) => (b ? resolve(b) : reject(new PagesRasterError())), 'image/png') } catch { reject(new PagesRasterError()) }
      })
      out.push({ name: pageFileName(i, sections.length), blob })
    }
    return out
  } finally {
    frame.remove()
  }
}

/** The PNGs as one zip Blob. */
export async function zipPagePngs(pngs) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const { name, blob } of pngs) zip.file(name, blob)
  return zip.generateAsync({ type: 'blob', compression: 'STORE' })
}
