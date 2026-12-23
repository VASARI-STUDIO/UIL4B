// Copy hands over something whole, or the page says what is missing.
//   MUTATION: drop the 1 px floor in RatioCalculator's `out`   -> 'an extreme ratio' fails.
//   MUTATION: remove `disabled` from the JSON-LD Copy button   -> 'empty structured data' fails.
//   MUTATION: remove the sizeNote line in FileConverter        -> 'a size past the limit' fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

for (const [name, viewport] of [['390', { width: 390, height: 664 }], ['1440', { width: 1440, height: 900 }]]) {
  test.describe(`at ${name}`, () => {
    test.use({ viewport, permissions: ['clipboard-read', 'clipboard-write'] })

    test('an extreme ratio or a huge size is refused with a reason', async ({ page }) => {
      watch(page, 'someone typing an unusual ratio')
      await go(page, '/create/aspect-ratio')
      const copy = page.locator('.arc-page .arc-copy')
      await expect(copy).toBeEnabled()
      await page.getByLabel('Ratio width').fill('100000')
      await page.getByLabel('Ratio height').fill('1')
      await expect(copy).toBeDisabled()
      await expect(page.getByRole('alert')).toHaveText(/other side outside 1 to 100,000 px/)
      await page.getByLabel('Ratio height').fill('100000')
      await expect(copy).toBeEnabled()
      await page.getByLabel('Known width in pixels').fill('999999999')
      await expect(copy).toBeDisabled()
      await expect(page.getByRole('alert')).toHaveText('Enter a size up to 100,000 px.')
    })

    test('empty structured data does not copy, and says what to add', async ({ page }) => {
      watch(page, 'someone adding structured data')
      await go(page, '/seo')
      await page.getByRole('tab', { name: 'Structured data' }).click()
      const copy = page.locator('.seo-tags-head').getByRole('button', { name: 'Copy', exact: true })
      await expect(copy).toBeDisabled()
      await expect(page.getByText('Add the site name to copy this.')).toBeVisible()
      await page.getByRole('textbox', { name: 'Site name' }).fill('Harbour')
      await page.getByRole('textbox', { name: 'URL' }).fill('https://harbour.test')
      await expect(copy).toBeEnabled()
      await copy.click()
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('"name": "Harbour"')
    })

    test('a size past the limit is explained beside the field', async ({ page }) => {
      watch(page, 'someone enlarging a picture')
      await go(page, '/create/file-converter')
      const png = await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 60; c.height = 40
        c.getContext('2d').fillRect(0, 0, 60, 40)
        return c.toDataURL('image/png').split(',')[1]
      })
      await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
      const width = page.locator('#fc-img-out-w')
      await width.scrollIntoViewIfNeeded()
      await width.fill('999999')
      await width.blur()
      await expect(page.getByText(/The longest side a browser can make is 16,384 px/)).toBeVisible()
    })
  })
}
