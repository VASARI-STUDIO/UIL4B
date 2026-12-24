// With the phone's text at double size, the words on these pages stay on the screen.
// Seen to fail on the build before, on every page listed.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.use({ viewport: { width: 320, height: 664 }, isMobile: true, hasTouch: true })

const doubleText = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('body *')].filter((el) => el.style).map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
  for (const [el, size] of all) el.style.setProperty('font-size', `${size * 2}px`, 'important')
})
const offScreen = (page, scope) => page.locator(scope).evaluateAll((roots) => {
  const out = new Set()
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement
      if (!walk.currentNode.data.trim() || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
      let unseen = false
      for (let up = el; up; up = up.parentElement) {
        // Words for a screen reader alone, and lines shortened with an ellipsis on purpose.
        const cs = getComputedStyle(up)
        if ((cs.position === 'absolute' && up.offsetWidth <= 1) || cs.textOverflow === 'ellipsis') unseen = true
      }
      if (unseen) continue
      const range = document.createRange()
      range.selectNodeContents(walk.currentNode)
      for (const r of range.getClientRects()) if (r.width > 1 && (r.right > innerWidth + 1 || r.left < -1)) out.add(walk.currentNode.data.trim().slice(0, 40))
    }
  }
  return [...out]
})

for (const [route, scope] of [
  ['/seo', '.seo-grid'],
  ['/learn/help', '.rd-end'],
  ['/privacy', '.lgl-p'],
  ['/create/alt-text', '.alt-main'],
  ['/create/3d-converter', '.v3d-outs'],
]) {
  test(`${route} at 320: every word is on screen`, async ({ page }) => {
    watch(page, 'someone with large phone text')
    await go(page, route)
    await expect(page.locator(scope).first()).toBeAttached()
    await doubleText(page)
    expect(await offScreen(page, scope)).toEqual([])
  })
}

test('3D converter: a long file name with no spaces is shown whole', async ({ page }) => {
  watch(page, 'someone who picked the wrong file')
  await go(page, '/create/3d-converter')
  const name = `${'a_very_long_export_name_from_a_camera_'.repeat(3)}.txt`
  await page.locator('input[type=file]').first().setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from('not a model') })
  const words = page.locator('.v3d-error-text')
  await expect(words).toContainText('camera')
  const box = await words.evaluate((el) => [el.scrollWidth - el.clientWidth, el.getBoundingClientRect().right - innerWidth])
  expect(box[0]).toBeLessThanOrEqual(1)
  expect(box[1]).toBeLessThanOrEqual(0)
})

test('SEO at 320: each tab holds its own words', async ({ page }) => {
  watch(page, 'someone with large phone text')
  await go(page, '/seo')
  await doubleText(page)
  const spilled = await page.locator('.seo-tab').evaluateAll((tabs) => tabs.filter((tab) => {
    const range = document.createRange()
    range.selectNodeContents(tab)
    const words = range.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    return words.left < box.left || words.right > box.right || words.bottom > box.bottom
  }).map((tab) => tab.textContent))
  expect(spilled).toEqual([])
})
