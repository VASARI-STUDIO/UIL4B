// The SEO tool on a phone: the search result is on the first screen ahead of the fields, and its title and
// description stay in view under the tool's bar while each field is filled in.
// Seen to fail: put the preview column back after the fields in MetaInspector.jsx, or drop `position: sticky`
// from the search result in seo-inspector.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const box = (page, sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height } })

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true })

    test('the search result leads and stays in view while typing', async ({ page }) => {
      watch(page, 'writing a page title and description on a phone')
      await go(page, '/seo')
      await expect(page.locator('.seo-serp-title')).toBeVisible()
      expect((await box(page, '.seo-serp-desc')).bottom, 'the whole result is on the first screen').toBeLessThanOrEqual(height - 60)
      expect((await box(page, '.seo-serp')).bottom).toBeLessThanOrEqual((await box(page, '.seo-field')).top)

      const fields = page.locator('.seo-field :is(input, textarea)')
      const words = ['Handmade mugs and plates | Clay Lane', 'Mugs, plates and bowls thrown in a small Brisbane studio, glazed by hand and sent anywhere in Australia within three days of ordering.', 'https://example.com/mugs', 'handmade mugs']
      await fields.first().focus()
      for (let i = 0; i < words.length; i += 1) {
        await page.keyboard.insertText(words[i])
        await expect(fields.nth(i)).toHaveValue(words[i])
        const bar = await box(page, '.tl-toolbar'), title = await box(page, '.seo-serp-title')
        const pinned = await box(page, '.seo-serp'), field = await fields.nth(i).evaluate((el) => el.getBoundingClientRect().top)
        expect(title.top, `field ${i + 1}: the title clears the tool bar`).toBeGreaterThanOrEqual(bar.bottom - 1)
        expect(field, `field ${i + 1} is not under the pinned result`).toBeGreaterThanOrEqual(pinned.bottom - 1)
        if (i < words.length - 1) await page.keyboard.press('Tab')
      }
      await expect(page.locator('.seo-serp-title')).toHaveText(words[0])

      // Backwards too: whatever takes focus, from the last button up to the title, clears the pinned result.
      await page.locator('.seo-btn--primary').focus()
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('Shift+Tab')
        // The field settles a frame after it takes focus.
        await expect.poll(() => page.evaluate(() => {
          const el = document.activeElement
          if (!el.closest('.seo-field')) return ''
          const gap = el.getBoundingClientRect().top - document.querySelector('.seo-serp').getBoundingClientRect().bottom
          return gap < -1 ? `"${el.placeholder}" is ${Math.round(-gap)}px behind the pinned result` : ''
        }), { timeout: 1500 }).toBe('')
      }

      // Turning the phone mid-word keeps the field, its text and the caret.
      await fields.nth(1).focus()
      await page.keyboard.press('End')
      await page.setViewportSize({ width: 844, height: 390 })
      await expect(page.locator('.seo-preview-col')).toHaveCount(1)
      await expect(fields.nth(1)).toBeFocused()
      await page.keyboard.insertText(' More.')
      await expect(fields.nth(1)).toHaveValue(`${words[1]} More.`)
      await page.setViewportSize({ width, height })
      await expect(page.locator('.seo-preview-col')).toHaveCount(0)
      await expect(fields.nth(1)).toBeFocused()
    })
  })
}

// Seen to fail: take scoreCopy out of MetaInspector.jsx.
for (const [width, height] of [[390, 664], [320, 568]]) {
  test.describe(`${width}x${height}, the score`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true })
    test('is repeated in the tool bar only once it has scrolled away', async ({ page }) => {
      watch(page, 'filling in the last fields on a phone')
      await go(page, '/seo')
      const fields = page.locator('.seo-field :is(input, textarea)')
      await fields.first().fill('Handmade mugs and plates | Clay Lane')
      const copy = page.locator('.seo-score-copy'), score = page.locator('.seo-score')
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await expect(copy).toHaveCount(0)
      await fields.last().tap()
      await expect(copy).toBeVisible()
      await expect(copy.locator('b')).toHaveText(await score.locator('.seo-score-num').textContent())
      const c = await box(page, '.seo-score-copy'), bar = await box(page, '.tl-toolbar')
      expect(c.top).toBeGreaterThanOrEqual(bar.top)
      expect(c.bottom).toBeLessThanOrEqual(bar.bottom)
      const side = (sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right] })
      expect((await side('.seo-score-copy'))[0], 'clear of the tool name').toBeGreaterThanOrEqual((await page.locator('#seo-title').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right })) - 1)
      const down = page.locator('.seo-score-copy')
      for (let y = await page.evaluate(() => window.scrollY); y < await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight); y += 60) {
        await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y)
        await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))) }))
        const stray = await down.evaluateAll(([el]) => {
          if (!el) return null
          const c = el.getBoundingClientRect(), b = document.querySelector('.tl-toolbar').getBoundingClientRect(), nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--chrome-h')) || 56
          return c.bottom > nav && (c.top < b.top - 1 || c.bottom > b.bottom + 1) ? [c.top, c.bottom, b.top, b.bottom] : null
        })
        expect(stray, `at ${y} the score has left the tool bar`).toBeNull()
      }
      await fields.last().tap()
      expect((await side('.seo-score-copy'))[1], 'clear of More').toBeLessThanOrEqual((await side('.tl-more-btn'))[0])
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await expect(copy).toHaveCount(0)
    })
  })
}

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 664, height: 390 }, isMobile: true, hasTouch: true })
  test('nothing is pinned over the fields', async ({ page }) => {
    watch(page, 'filling in the SEO fields sideways')
    await go(page, '/seo')
    await expect(page.locator('.seo-serp')).toHaveCSS('position', 'static')
  })
})

test.describe('1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test('the result stays beside the fields', async ({ page }) => {
    watch(page, 'writing a page title at a desk')
    await go(page, '/seo')
    const field = await box(page, '.seo-field'), score = await box(page, '.seo-score')
    expect(Math.abs(field.top - score.top)).toBeLessThanOrEqual(12)
  })
})
