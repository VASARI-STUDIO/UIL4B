// THE BAR IS THE COLOUR OF THE PAGE UNDER IT, on every kind of page, so it never reads as a strip.
//
// MUTATION: in nav-bar.css set the bar's background to var(--bar): every line goes red.
// In barGround.js drop a tool from the list: that tool's line goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PAGES = ['/', '/plans', '/discover', '/community', '/learn', '/learn/type-scales', '/tools', '/seo',
  '/create/palette', '/create/contrast', '/create/tint', '/create/gradient', '/create/semantic-color', '/create/aspect-ratio',
  '/create/type-scale', '/create/font-pair', '/create/font-gallery', '/create/icons', '/create/emoji', '/create/file-converter',
  '/create/3d-converter', '/create/alt-text']

// The average colour of a strip the width of the window, read from what is drawn.
const strip = async (page, y, width) => {
  const shot = (await page.screenshot({ clip: { x: 0, y, width, height: 2 } })).toString('base64')
  return page.evaluate(async (data) => {
    const img = new Image()
    img.src = `data:image/png;base64,${data}`
    await img.decode()
    const ctx = Object.assign(document.createElement('canvas'), { width: img.width, height: 1 }).getContext('2d')
    ctx.drawImage(img, 0, 0)
    const seen = {}
    const px = ctx.getImageData(0, 0, img.width, 1).data
    for (let i = 0; i < px.length; i += 4) { const k = `${px[i]},${px[i + 1]},${px[i + 2]}`; seen[k] = (seen[k] || 0) + 1 }
    return Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)
  }, shot)
}
const apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1440]) {
    test(`the bar matches the page under it, ${theme}, ${width}`, async ({ page }) => {
      test.slow()
      watch(page, 'someone moving from page to page')
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: width < 768 ? 664 : 900 })
      const off = []
      const check = async (path) => {
        await go(page, path)
        await expect(page.locator('main h1, main h2, main button').first()).toBeAttached()
        // The bar's last rows, clear of its words, against the first rows of the page. A tool draws its surface once its code is in.
        const difference = async () => apart(await strip(page, 53, width), await strip(page, 57, width))
        await expect.poll(difference, { timeout: 3000 }).toBeLessThanOrEqual(3).catch(async () => off.push(`${path} ${await difference()}`))
      }
      for (const path of PAGES) await check(path)
      await signIn(page, { plan: 'free', projects: 3 })
      for (const path of ['/projects', '/settings']) await check(path)
      expect(off).toEqual([])
    })
  }

  // MUTATION: in font-gallery.css put var(--tl-page) back on .fg-bar2--phone: the bar is a strip above it again.
  test(`the phone font filters meet the bar in its own colour when scrolled, ${theme}`, async ({ page }) => {
    watch(page, 'someone scrolling fonts on a phone')
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 664 })
    await go(page, '/create/font-gallery')
    await expect(page.locator('.fg-bar2--phone')).toBeVisible()
    await page.evaluate(() => scrollTo(0, 600))
    await expect.poll(async () => apart(await strip(page, 53, 390), await strip(page, 57, 390))).toBeLessThanOrEqual(3)
  })

  test(`words scrolled under the bar never show through, ${theme}`, async ({ page }) => {
    watch(page, 'someone reading a guide')
    await page.emulateMedia({ colorScheme: theme })
    for (const path of ['/', '/learn/type-scales', '/create/font-gallery']) {
      await go(page, path)
      await page.evaluate(() => scrollTo(0, 600))
      const bar = page.locator('.pnav')
      const look = await bar.evaluate((el) => { const s = getComputedStyle(el); return { ground: s.backgroundColor, alpha: s.opacity, line: s.borderBottomWidth, shadow: s.boxShadow } })
      expect(look.ground, path).toMatch(/^rgb\(/)
      expect(look, path).toMatchObject({ alpha: '1', line: '0px', shadow: 'none' })
    }
  })
}

test('the current page keeps one stone shape, at the top and scrolled, and hands it to an open menu', async ({ page }) => {
  watch(page, 'someone checking where they are')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/learn/type-scales')
  const mark = () => page.evaluate(() => [...document.querySelectorAll('.pnav-dest')].map((el) => {
    const s = getComputedStyle(el, '::after')
    return s.content !== 'none' && s.backgroundColor !== 'rgba(0, 0, 0, 0)' ? { name: el.querySelector('.pnav-label').textContent, height: Math.round(parseFloat(s.height)), fill: s.backgroundColor } : null
  }).filter(Boolean))
  const top = await mark()
  expect(top).toHaveLength(1)
  expect(top[0]).toMatchObject({ name: 'Learn', height: 44 })
  expect(top[0].fill).not.toBe(await page.locator('.pnav').evaluate((el) => getComputedStyle(el).backgroundColor))
  await page.evaluate(() => scrollTo(0, 600))
  expect(await mark()).toEqual(top)
  await page.getByRole('button', { name: 'Tools menu' }).click()
  await expect(page.locator('.pnav-dest.is-open')).toHaveCount(1)
  expect(await mark()).toEqual([{ ...top[0], name: 'Tools' }])
})
