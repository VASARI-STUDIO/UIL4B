// Every visitor page closes with the same footer; pages inside the app keep the quiet one.
// On a phone the link columns are rows that open, on every page.
//
// MUTATION: in SpectrumFooter.jsx draw <Sky /> or the wordmark on `home` alone, or add a column,
// and the pages fail. Put an icon back in `.sp-footer-cta` and the plain-button
// check fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const VISITOR = ['/', '/plans', '/tools', '/learn', '/learn/help', '/discover', '/sitemap', '/privacy']
const HAS_ITS_OWN_CALL = new Set(['/', '/plans', '/tools'])

// Seen to fail: in SpectrumFooter.jsx fold the links on the homepage alone.
async function linksAreDrawn(footer, width) {
  if (width > 767) {
    await expect(footer.locator('.sp-footer-col-h')).toHaveText(['Tools', 'Product', 'Learn', 'Support', 'Legal'])
    return
  }
  const rows = footer.locator('.sp-fold h3 button')
  await expect(rows).toHaveText(['Tools', 'Learn', 'Community', 'Support'])
  await rows.first().click()
  const link = footer.locator('#sp-fold-Tools').getByRole('link', { name: 'All tools' })
  await expect(link).toHaveAttribute('href', '/tools')
  // The words read against the footer's own ground in either theme.
  const ink = await link.evaluate((el) => getComputedStyle(el).color)
  const ground = await footer.evaluate((el) => getComputedStyle(el).backgroundColor)
  const light = (c) => Number(c.match(/\d+/)[0]) > 128
  expect(light(ink), `${ink} on ${ground}`).toBe(!light(ground))
  const box = await footer.locator('.sp-fold').boundingBox()
  expect([Math.round(box.x), Math.round(box.x + box.width)]).toEqual([16, width - 16])
}

for (const [width, height] of [[1440, 900], [390, 664]]) {
  test.describe(`visitor footer at ${width}`, () => {
    test.use({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500 })

    for (const route of VISITOR) {
      test(`${route} closes with the one footer`, async ({ page }) => {
        watch(page, 'a visitor at the foot of a page')
        await go(page, route)
        const footer = page.getByRole('contentinfo')
        await expect(footer).toHaveCount(1)
        await linksAreDrawn(footer, width)
        if (route !== '/' || width > 767) await expect(footer.locator('.sp-footer-say')).toBeVisible()
        await expect(footer.locator('.sp-footer-mark')).toHaveCount(1)
        const button = footer.getByRole('link', { name: 'Open the toolkit' })
        if (HAS_ITS_OWN_CALL.has(route)) {
          await expect(button).toHaveCount(0)
          return
        }
        await expect(button).toHaveAttribute('href', '/projects')
        await expect(button.locator('svg'), 'a plain button').toHaveCount(0)
        expect(await button.evaluate((el) => getComputedStyle(el, '::before').content), 'a filled button wears no ring').toBe('none')
        const pad = await button.evaluate((el) => { const c = getComputedStyle(el); return [c.paddingLeft, c.paddingRight, el.getBoundingClientRect().height] })
        expect(pad[0], 'the words are centred').toBe(pad[1])
        expect(pad[2]).toBeGreaterThanOrEqual(44)
        // The links stay inside the page's margin at every width.
        const edge = await footer.locator('.sp-footer-inner').evaluate((el) => getComputedStyle(el).paddingLeft)
        expect(edge).toBe(width < 500 ? '16px' : '52px')
      })
    }

    test('a page inside the app keeps links and small print only', async ({ page }) => {
      watch(page, 'someone working in their projects')
      await go(page, '/projects')
      const footer = page.getByRole('contentinfo')
      await linksAreDrawn(footer, width)
      await expect(footer.locator('.sp-footer-say')).toHaveCount(0)
      await expect(footer.locator('.sp-footer-mark')).toHaveCount(0)
    })
  })
}
