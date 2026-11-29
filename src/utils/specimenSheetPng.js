// The style specimen sheet as a PNG, drawn in the browser. The sheet is the same
// markup the free SVG download hands out, labels included (`<text>`), so drawing it
// here gives nothing away; the server glyph renderer draws no text, so it cannot
// draw this sheet. Single icon PNGs stay on the server (src/utils/glyphExport.js).

/** Draw `svgText` at its own size and resolve the PNG Blob. Rejects when it cannot. */
export async function specimenSheetPngBlob(svgText) {
  const svgUrl = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = svgUrl
    await img.decode()
    const w = img.naturalWidth || 0
    const h = img.naturalHeight || 0
    if (!w || !h) throw new Error('svg has no size')
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no canvas context')
    ctx.drawImage(img, 0, 0, w, h)
    return await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png encode failed'))), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(svgUrl)
  }
}
