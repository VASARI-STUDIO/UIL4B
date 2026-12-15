// The logo pack for a kit's zip: every logo version as an outlined SVG (no <text>, no font needed), a PNG at 512, 1024 and 2048 wide with
// a transparent ground, and a one-page vector PDF. The SVGs come from the book's own download writer, which sets the name in the display
// face with opentype.js; the PNGs are drawn with resvg (wasm, no fonts loaded), the PDFs by svgPdf.js.
//
// A version that still holds live text (a supplied logo with <text>, or a face with no outlines to use) is left out and named in
// logos/README.txt, because it would draw in whatever font the opening app falls back to.
import { logoFiles, hasLiveText } from '../fonts/v2/08_v2_book/lib/site/downloads.js'
import { renderPng } from '../../library/glyphPng.js'
import { svgToPdf } from './svgPdf.js'

export const PNG_SIZES = [512, 1024, 2048]
const DRAWN = new Map(), DRAWN_MAX = 40

/** { files, skipped } for the zip: logos/svg, logos/png and logos/pdf. Never throws; a version that cannot be made is left out. */
export async function logoPackFiles(theme) {
  const files = {}, skipped = []
  let list
  try { list = logoFiles(theme) } catch { return { files, skipped: [{ name: 'all logos', why: 'the logo could not be drawn' }] } }
  for (const [path, svg] of Object.entries(list.files)) {
    const base = path.replace(/^assets\/logo\//, '').replace(/\.svg$/, '')
    if (hasLiveText(svg)) { skipped.push({ name: base, why: 'it holds live text' }); continue }
    files[`logos/svg/${base}.svg`] = svg
    // The drawing is the slow part (the 2048 PNG most of all) and the same brand is exported again and again, so a version that was drawn
    // for this exact markup and title is reused. Only a complete drawing is kept: a size that failed is tried again next time.
    const key = `${theme.brand.name}\n${base}\n${svg}`
    let drawn = DRAWN.get(key)
    if (!drawn) {
      drawn = { png: {}, pdf: svgToPdf(svg, `${theme.brand.name} ${base}`) }
      for (const px of PNG_SIZES) {
        try {
          const png = await renderPng(svg, px)
          if (png) drawn.png[px] = Buffer.from(png.base64, 'base64')
        } catch { /* this size is left out */ }
      }
      if (PNG_SIZES.every((px) => drawn.png[px]) && drawn.pdf) { if (DRAWN.size >= DRAWN_MAX) DRAWN.delete(DRAWN.keys().next().value); DRAWN.set(key, drawn) }
    }
    for (const px of PNG_SIZES) if (drawn.png[px]) files[`logos/png/${base}-${px}.png`] = drawn.png[px]
    if (drawn.pdf) files[`logos/pdf/${base}.pdf`] = drawn.pdf
  }
  if (Object.keys(files).length) {
    files['logos/README.txt'] = `${theme.brand.name}: logos
${'='.repeat(String(theme.brand.name).length + 7)}

svg/   Outlined: the letters are shapes, so the files open in Figma, Illustrator, Affinity and a browser without the font installed.
png/   The same logos at 512, 1024 and 2048 pixels wide, on a transparent ground. Light-on-dark versions look empty on a white page; place them on their dark or brand ground.
pdf/   One page each, vector, for print and for placing in InDesign.

File names read <name>-<symbol|wordmark|lockup>-<light|dark|brand>: the colours are made for that ground.
${skipped.length ? `\nNot included, because the file would depend on an installed font: ${skipped.map((x) => x.name).join(', ')}.\n` : ''}`
  }
  return { files, skipped }
}
