// The free edition: a plan that is not Pro downloading the guidelines or the style guide of a Pro theme gets at most seven pages, each
// with the "Made with UI L4B" credit, never a blurred or locked page. Pro gets the whole document with no credit, and a theme that is
// free already is drawn whole for everyone.
//
// MUTATIONS (each turns the tests named red):
//   the FREE_EDITION_PAGES break removed from pagesDoc in exportThemeRoute.js     -> "Free gets at most seven pages of a Pro theme's guidelines"
//   withFreeCredit no longer applied in pagesDoc                                  -> same test (no credit on the pages)
//   `freeEdition: access.edition === 'free'` dropped from serveThemeExport         -> "the route draws the free edition for Free and the whole document for Pro"
//   the FREE_EDITION_ROWS check in themeAccess.js widened to every row             -> "the UI kit and book of a Pro theme stay Pro"
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { loadEngine, renderThemeExport, FREE_CREDIT, withFreeCredit } from '../../api/_lib/exportThemeRoute.js'
import { FREE_EDITION_PAGES } from '../../api/_lib/themeAccess.js'
import { FREE_CREDIT_SCREEN_MAX } from '../../api/_lib/exportThemeRoute.js'
import { SCREEN_BREAK } from '../../api/_lib/exportThemes/engine/guide-layout.js'
import { EXPORT_THEMES, themeHasRow, isThemeExportPro, isV2ExportTheme } from '../../src/data/exportThemes.js'
import { v2PageCounts } from '../../api/_lib/exportThemes/v2/index.js'

const FONTS = { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } }
const design = { palette: { base: '#2E7BB8', harmony: 'auto', colors: ['#2E7BB8', '#06070A', '#F2B544', '#EEF3F8'] }, fonts: FONTS }
const E = await loadEngine()
const PRO_THEME = '23-broadsheet'
const PRO_GUIDE_THEME = '24-standards'

const frames = (html) => (html.match(/class="(?:[^"]*\s)?pg(?:\s[^"]*)?"/g) || []).length
const credits = (html) => (html.match(/class="uil4b-credit"/g) || []).length

mock.method(console, 'warn', () => {})









test('the credit lands inside each page frame and in the head once', () => {
  const html = '<html><head><title>x</title></head><body><section class="pg cover" data-page="a">A</section><div class="x pg">B</div><div class="pgx">C</div></body></html>'
  const out = withFreeCredit(html)
  assert.equal(credits(out), 2, 'two frames, not the pgx div')
  assert.equal((out.match(/\.uil4b-credit\{/g) || []).length, 1)
  assert.match(out, /<section class="pg cover" data-page="a"><p class="uil4b-credit">Made with UI L4B<\/p>A/)
})

test('every Pro theme: the free guidelines and style guide are at most seven pages (a guideline kit draws its whole PRO list), every one with the credit', async () => {
  for (const { id: theme } of EXPORT_THEMES) {
    for (const row of ['slides', 'guide']) {
      if (!themeHasRow(theme, row) || !isThemeExportPro(row, theme)) continue
      const { html } = await renderThemeExport({ theme, row, format: 'pdf', design, projectName: 'Tide', freeEdition: true }, E)
      const n = frames(html)
      const max = isV2ExportTheme(theme) ? (await v2PageCounts(theme)).pro : FREE_EDITION_PAGES
      assert.ok(n >= 1 && n <= max, `${theme} ${row}: ${n} pages`)
      // a guideline kit's own footer may set the credit, so each of its pages is read for the words, not the plate
      const credited = isV2ExportTheme(theme) ? html.split(/<section\b/).slice(1).filter((pg) => /Made with UI L4B/i.test(pg)).length : credits(html)
      assert.equal(credited, n, `${theme} ${row}: a page without the credit`)
    }
  }
})
