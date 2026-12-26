// Pages start on shared edges and leave the same space under the top bar: 56px on a computer, 32px on a phone.
// The wide pages start at 52px, the reading pages at 100px, Settings (a 1060px column) at 190px, and every page at 16px on a phone.
// Seen to fail: put `.tm` back to 64px of top padding, or .srf-wrap back to --page-inline.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PAGES = [
  ['/discover', 52], ['/tools', 52], ['/community', 52],
  ['/learn/help', 100], ['/settings', 190], ['/info', 100], ['/privacy', 100], ['/feedback', 100], ['/sitemap', 100],
]

for (const [width, height, space] of [[1440, 900, 56], [390, 664, 32]]) {
  const phone = width < 500
  test(`at ${width} every page leaves ${space}px under the bar`, async ({ page }) => {
    watch(page, 'someone moving between pages')
    await page.setViewportSize({ width, height })
    for (const [route, edge] of PAGES) {
      await go(page, route)
      const h1 = page.locator('h1:visible').first()
      await expect(h1).toBeVisible()
      await expect.poll(() => h1.evaluate((e) => {
        const bar = document.querySelector('.pnav').getBoundingClientRect().bottom
        const { left, top } = e.getBoundingClientRect()
        return [Math.round(left), Math.abs(top - bar)]
      }).then(([left, gap]) => (left === (phone ? 16 : edge) && Math.abs(gap - space) <= 2 ? 'ok' : `${left}px from the left, ${gap}px under the bar`)), { message: route }).toBe('ok')
    }
  })
}

// The SEO page's three tools are one switch at every width: a raised pill on a track.
// Seen to fail: give `.seo-tab` back its own border and no track.
for (const theme of ['light', 'dark']) {
  test(`the SEO tools are one switch in ${theme}`, async ({ page }) => {
    watch(page, 'someone choosing an SEO tool')
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/seo')
    const look = (sel) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundColor)
    const clear = 'rgba(0, 0, 0, 0)'
    expect(await look('.seo-tabs'), 'the track is drawn').not.toBe(clear)
    expect(await look('.seo-tab:not(.is-active)'), 'a resting tool is plain').toBe(clear)
    expect(await look('.seo-tab.is-active'), 'the chosen tool is raised').not.toBe(await look('.seo-tabs'))
  })
}

for (const width of [570, 600, 640]) {
  test(`SEO tabs keep every word on screen with double-size text at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    watch(page, 'someone with large text')
    await go(page, '/seo')
    const cut = await page.locator('.seo-tabs').evaluate((row) => {
      const all = [...row.querySelectorAll('*'), row].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
      for (const [el, size] of all) el.style.setProperty('font-size', `${size * 2}px`, 'important')
      return [...row.querySelectorAll('.seo-tab')].filter((tab) => {
        const range = document.createRange()
        range.selectNodeContents(tab)
        const words = range.getBoundingClientRect()
        const box = tab.getBoundingClientRect()
        return words.right > box.right + 1 || words.left < box.left - 1 || words.bottom > box.bottom + 1 || box.right > innerWidth
      }).map((tab) => tab.textContent)
    })
    expect(cut).toEqual([])
  })
}
