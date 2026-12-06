// THE GUIDELINE KITS AS PNG PAGES, DRAWN IN CHROMIUM.
//
// The Guidelines PNG option fetches the same print document the PDF uses and draws every page in the browser
// (src/utils/pagesRaster.js). This builds that document with the real route (renderThemeExport) for each kit the dialog offers, for a
// Pro book at 16:9 and a Free edition at A4, runs the real rasteriser in Chromium, and checks what comes out:
//   1. one PNG per page, by kit: Foundry 32 for Pro and 7 for the Free edition, Fieldwork 35 and 7, Daybook 30 and 7;
//   2. each PNG is twice the page's size (2560 x 1440 at 16:9, 1588 x 2246 at A4);
//   3. the project's own primary colour is drawn: the palette page holds pixels of that hex.
//
// Seen to fail: in pagesRaster.js load the page SVG from URL.createObjectURL(new Blob([svg])) instead of a data: URL. Chromium
// taints the canvas for a blob SVG with foreignObject, toBlob throws, and every case fails with the browser fallback message.

import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { loadEngine, renderThemeExport } from '../../api/_lib/exportThemeRoute.js'
import { OFFERED_THEMES } from '../../src/data/exportThemes.js'

const KITS = OFFERED_THEMES.filter((t) => t.v2).map((t) => t.id)
const PRIMARY = '#2F6B4F'
const design = { palette: { base: PRIMARY, harmony: 'auto', colors: [PRIMARY, '#1B1F1C', '#E9C46A', '#F4F1EA', '#C8553D'] }, fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } } }
// The module as the browser runs it, without its exports and its zip helper (which imports jszip).
const RASTER = fs.readFileSync(path.resolve('src/utils/pagesRaster.js'), 'utf8').replace(/^export /gm, '').replace(/async function zipPagePngs[\s\S]*$/, '')
const CASES = [
  { label: 'Pro, 16:9', page: '16x9', free: false, w: 2560, h: 1440 },
  { label: 'Free edition, A4', page: 'a4-portrait', free: true, w: 1588, h: 2246 },
]
// Each kit has its own page count (the dialog quotes them: KIT_PRO_PAGES and KIT_FREE_PAGES in exportThemePicker.js), written out here by hand.
const PAGES = { '38-foundry': { pro: 32, free: 32 }, '42-fieldwork': { pro: 35, free: 35 }, '43-daybook': { pro: 30, free: 30 }, '45-uil4b': { pro: 22, free: 22 } }

let E
test.beforeAll(async () => { E = await loadEngine() })

for (const theme of KITS) {
  for (const c of CASES) {
    test(`${theme}, ${c.label}: every page draws as a PNG in the project's colours`, async ({ page }) => {
      test.setTimeout(120_000)
      const { html } = await renderThemeExport({ theme, row: 'slides', format: 'pdf', design, projectName: 'Tidewater Rowing', page: c.page, freeEdition: c.free }, E)
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addScriptTag({ content: `${RASTER}\nwindow.renderPagePngs = renderPagePngs` })
      const out = await page.evaluate(async ({ doc, hex }) => {
        try {
          const pngs = await window.renderPagePngs(doc, { scale: 2 })
          const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
          const sizes = []
          let hits = 0
          for (const [i, { blob }] of pngs.entries()) {
            const bmp = await createImageBitmap(blob)
            sizes.push([bmp.width, bmp.height])
            if (i > 0 && hits === 0) {
              const cv = new OffscreenCanvas(bmp.width / 4, bmp.height / 4)
              const cx = cv.getContext('2d')
              cx.drawImage(bmp, 0, 0, cv.width, cv.height)
              const d = cx.getImageData(0, 0, cv.width, cv.height).data
              for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - want[0]) < 4 && Math.abs(d[k + 1] - want[1]) < 4 && Math.abs(d[k + 2] - want[2]) < 4) hits++
            }
          }
          return { n: pngs.length, sizes, hits }
        } catch (e) { return { error: String(e?.message || e) } }
      }, { doc: html, hex: PRIMARY })
      expect(out.error, 'the pages draw').toBeUndefined()
      expect(PAGES[theme], `${theme} has its page counts written in this spec`).toBeTruthy()
      expect(out.n).toBe(c.free ? PAGES[theme].free : PAGES[theme].pro)
      for (const [w, h] of out.sizes) expect([w, h]).toEqual([c.w, c.h])
      expect(out.hits, `the project's primary ${PRIMARY} is drawn`).toBeGreaterThan(50)
    })
  }
}
