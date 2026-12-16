// Type Scale: when a face fails to load, the notice names the face that failed.
//
// The heading face and the body face are both checked, so a body face that fails
// is not shown silently in the fallback. The sample kit sets both in one family,
// so one failure is named once, not as "X and X". (Two different families failing
// one at a time is not driven here: the sample kit no longer opens on a pair, and
// no spec stages a different pair on this tool yet. The product still names
// "A and B" when they differ: failedLine in TypeScale.jsx.)
//
// The stylesheet request for a family is aborted to fail it; the other family's
// stylesheet is answered with an empty sheet and the FontFaceSet reports it loaded,
// so the outcome does not depend on the runner reaching Google Fonts.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const ROUTE = '/create/type-scale'
const FAMILY = 'Instrument Sans'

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

// The step list is the Scale view; the page opens on the Page view, whose preview does not carry the notice.
const showScale = (page) => page.getByRole('tab', { name: 'Scale', exact: true }).click()

const notice = (page) => page.locator('.tsc-row-err')

test.describe('Type Scale font failure notice', () => {
  test('a family that fails is named once, although heading and body both use it', async ({ page }) => {
    watch(page, 'designer whose sample kit font is blocked')
    await fontsWhere(page, [FAMILY])
    await go(page, ROUTE)
    await showScale(page)
    await expect(notice(page)).toHaveCount(1)
    await expect(notice(page)).toContainText(`${FAMILY} didn’t load.`)
    await expect(notice(page)).not.toContainText(' and ')
    await expect(page.locator('.tsc-row--static[role="alert"]').getByRole('button', { name: 'Retry' })).toBeVisible()
  })

  test('when the family loads, there is no notice', async ({ page }) => {
    watch(page, 'designer whose fonts all load')
    await fontsWhere(page, [])
    await go(page, ROUTE)
    await showScale(page)
    await expect(page.locator('.tsc-row-text').first()).toBeVisible()
    await expect(notice(page)).toHaveCount(0)
  })
})
