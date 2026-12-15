// Type Scale: when a face fails to load, the notice names every face that failed.
//
// The heading face has always been checked. The body face is now checked the same
// way, so a pair where only the body failed is not shown silently in the fallback,
// and a pair where both failed is named in one notice rather than by its first font.
//
// The stylesheet request for a family is aborted to fail it; the other family's
// stylesheet is answered with an empty sheet and the FontFaceSet reports it loaded,
// so the outcome does not depend on the runner reaching Google Fonts.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const ROUTE = '/create/type-scale'
const HEADING = 'Archivo'
const BODY = 'IBM Plex Sans'

/** Fail the stylesheets of `failing`; every other family loads. */
async function fontsWhere(page, failing) {
  await page.addInitScript((failed) => {
    const ok = (spec) => !failed.some((family) => spec.includes(`"${family}"`))
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        load: async (spec) => (ok(spec) ? [{}] : []),
        check: (spec) => ok(spec),
        ready: Promise.resolve(),
        add: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    })
  }, failing)
  await page.route('https://fonts.googleapis.com/css2**', (route) => {
    const family = new URL(route.request().url()).searchParams.getAll('family').join(' ')
    const fails = failing.some((name) => family.startsWith(name.replace(/ /g, '+')) || family.startsWith(name))
    return fails ? route.abort('blockedbyclient') : route.fulfill({ contentType: 'text/css', body: '/* loaded */' })
  })
}

const notice = (page) => page.locator('.tsc-row-err')

test.describe('Type Scale font failure notice', () => {
  test('a body face that fails on its own is named on the first body row', async ({ page }) => {
    watch(page, 'designer whose body font is blocked')
    await fontsWhere(page, [BODY])
    await go(page, ROUTE)
    await expect(notice(page)).toHaveCount(1)
    await expect(notice(page)).toContainText(`${BODY} didn’t load.`)
    await expect(notice(page)).not.toContainText(HEADING)
    // It sits on a body row: the heading rows still render the scale.
    const row = page.locator('.tsc-row--static[role="alert"]')
    const firstBody = await page.locator('[data-step]').evaluateAll((rows, name) => {
      const i = rows.findIndex((r) => r.classList.contains('tsc-row--static'))
      return i > 0 && rows.slice(0, i).every((r) => r.querySelector('.tsc-row-text--heading'))
    })
    expect(firstBody, 'the notice takes the first body row, after the heading rows').toBe(true)
    await expect(row.getByRole('button', { name: 'Retry' })).toBeVisible()
  })

  test('when both faces fail, one notice names both', async ({ page }) => {
    watch(page, 'designer whose fonts are both blocked')
    await fontsWhere(page, [HEADING, BODY])
    await go(page, ROUTE)
    await expect(notice(page)).toHaveCount(1)
    await expect(notice(page)).toContainText(`${HEADING} and ${BODY} didn’t load.`)
  })

  test('when only the heading face fails, the notice names only the heading face', async ({ page }) => {
    watch(page, 'designer whose heading font is blocked')
    await fontsWhere(page, [HEADING])
    await go(page, ROUTE)
    await expect(notice(page)).toHaveCount(1)
    await expect(notice(page)).toContainText(`${HEADING} didn’t load.`)
    await expect(notice(page)).not.toContainText(BODY)
  })
})
