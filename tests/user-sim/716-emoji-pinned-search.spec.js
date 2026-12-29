// The Emoji Library on a phone: search and categories stay under the nav all the way down the page, and choosing
// a category from deep down shows its first row, with the chosen chip whole.
// Seen to fail: remove the emoji toolbar's `position: sticky`, or the useResultsScroll call in EmojiLibrary.jsx.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// Only the rows near the screen are in the page, so a heading can be missing.
const read = (page) => page.evaluate(() => {
  const box = (sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom } : null }
  return { nav: box('.pnav'), bar: box('.emoji-toolbar'), head: box('.emoji-vhead'), name: document.querySelector('.emoji-vhead')?.textContent || '' }
})

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true })

    test('search and categories stay put, and a category opens at its first row', async ({ page }) => {
      watch(page, 'looking for a hand emoji from halfway down the page')
      await go(page, '/create/emoji')
      await expect(page.locator('.emoji-vhead').first()).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 2400))
      await expect.poll(async () => { const m = await read(page); return Math.round(m.bar.top - m.nav.bottom) }).toBeLessThanOrEqual(12)
      expect((await read(page)).bar.top).toBeGreaterThanOrEqual((await read(page)).nav.bottom)

      const chip = page.locator('.emoji-toolbar .lbry-filter', { hasText: 'Hands' })
      await chip.evaluate((el) => el.click())
      await expect.poll(async () => (await read(page)).name).toContain('Hands')
      await expect.poll(async () => { const m = await read(page); return m.head ? Math.round(m.head.top - m.bar.bottom) : -1 }, { message: 'the heading sits just under the bar' }).toBeGreaterThanOrEqual(8)
      const m = await read(page)
      expect(m.head.top - m.bar.bottom).toBeLessThanOrEqual(40)

      const inView = await chip.evaluate((el) => {
        const r = el.getBoundingClientRect(), t = el.closest('.lbry-toolbar-quick').getBoundingClientRect()
        return { right: t.right - r.right, left: r.left - t.left }
      })
      expect(inView.right, 'the chosen chip is clear of the edge fade').toBeGreaterThanOrEqual(24)
      expect(inView.left).toBeGreaterThanOrEqual(0)
    })

    test('moving back up by keyboard never hides the chosen emoji behind the bar', async ({ page }) => {
      watch(page, 'someone using a keyboard who goes back up the emoji')
      await go(page, '/create/emoji')
      await expect(page.locator('.emoji-cell').first()).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 1400))
      await page.waitForTimeout(300)
      await page.evaluate(() => { const c = [...document.querySelectorAll('.emoji-cell')].filter((el) => el.getBoundingClientRect().top > 400); c[0].focus() })
      const hidden = []
      for (let i = 0; i < 60; i += 1) {
        await page.keyboard.press('Shift+Tab')
        const at = await page.evaluate(() => {
          const el = document.activeElement
          if (!el.classList.contains('emoji-cell')) return null
          return { top: el.getBoundingClientRect().top, bar: document.querySelector('.emoji-toolbar').getBoundingClientRect().bottom, name: el.getAttribute('aria-label') }
        })
        if (at && at.top < at.bar) hidden.push(`${i + 1}: ${at.name}`)
      }
      expect(hidden).toEqual([])
    })
  })
}

// Seen to fail: take the two -20px and 20px shadows off .emoji-toolbar in icon-emoji-library.css.
test.describe('the pinned bar on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
  test('no emoji show between it and the header, corners included', async ({ page }) => {
    watch(page, 'scrolling the emoji on a phone')
    await go(page, '/create/emoji')
    const bar = page.locator('.emoji-toolbar')
    // Solid black emoji on a white page, so any dark pixel in the gap is one showing through.
    await page.addStyleTag({ content: ':root{--v3-ground:#fff!important}.emoji-cell{background:#000!important;border-radius:0!important}.emoji-toolbar{border-color:#fff!important}.pnav,.pnav *{border-color:#fff!important}' })
    for (const top of [900, 913, 926, 939]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top)
      await page.waitForTimeout(150)
      const y = Math.round((await bar.boundingBox()).y)
      const shot = (await page.screenshot({ clip: { x: 0, y: y - 7, width: 390, height: 12 } })).toString('base64')
      const dark = await page.evaluate(async (data) => {
        const image = new Image()
        image.src = `data:image/png;base64,${data}`
        await image.decode()
        const g = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')
        g.drawImage(image, 0, 0)
        const p = g.getImageData(0, 0, image.width, image.height).data
        let n = 0
        for (let i = 0; i < p.length; i += 4) if (p[i] < 100) n++
        return n
      }, shot)
      expect(dark, `emoji showing at ${top}`).toBe(0)
    }
  })
})

test.describe('sideways', () => {
  test.use({ viewport: { width: 664, height: 390 }, isMobile: true, hasTouch: true })
  test('a phone on its side keeps the bar in the page', async ({ page }) => {
    watch(page, 'browsing emoji with the phone on its side')
    await go(page, '/create/emoji')
    await expect(page.locator('.emoji-toolbar')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 1200))
    await expect.poll(async () => (await read(page)).bar.bottom).toBeLessThan(0)
  })
})

// Seen to fail: remove useLiftSearch from EmojiLibrary.jsx.
test.describe('390, searching with the keyboard up', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  test('the first matches sit above where the keyboard starts', async ({ page }) => {
    watch(page, 'someone looking for a rocket on a phone')
    await go(page, '/create/emoji')
    const field = page.getByRole('searchbox', { name: 'Search emoji' }).or(page.getByRole('textbox', { name: 'Search emoji' }))
    await field.tap()
    await field.pressSequentially('rocket')
    const first = page.getByRole('region', { name: /emojis for rocket/ }).getByRole('button').first()
    await expect.poll(async () => { const b = await first.boundingBox(); return b ? Math.round(b.y + b.height) : 999 }).toBeLessThanOrEqual(360)
  })
})
