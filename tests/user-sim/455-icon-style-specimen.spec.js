// ICON STYLE SPECIMEN: /create/icons/:name/styles shows one icon in every style it comes in.
//
//   Page        a heading with the icon's base name, a card per variant (style, pack, name), credits.
//   SVG sheet   free, signed out too: "Download SVG sheet" saves one SVG that labels every variant.
//   PNG sheet   Pro only: a free account, signed in or out, gets the upgrade dialog and no file;
//               Pro gets a PNG.
//   Layout      the two buttons share one row at 390, 768 and 1440 with no sideways scroll.
//
// The Iconify answers come from the committed stub (iconify-stub.js), which returns every name asked for.
//
// HOW TO SEE EACH FAIL (src/):
//   iconStyleVariants.js STYLE_SETS.ph loses '-fill'              -> the page test (no Fill card)
//   iconStyleVariants.js specimenSheetSvg drops the labels        -> the SVG test (no "Fill" in the file)
//   IconStyleSpecimen.jsx downloadPng skips the `!isPro` branch   -> the Free test (a file arrives, no dialog)
//   IconStyleSpecimen.jsx downloadPng gates Pro too               -> the Pro test (no download)
//   icon-style-specimen.css .iss-toolbar flex-wrap:wrap           -> the layout test (buttons stack)
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { answerIconifyBatches } from './iconify-stub.js'

const ROUTE = '/create/icons/ph%3Aheart-bold/styles'
const open = async (page) => {
  await go(page, ROUTE)
  await expect(page.locator('.iss-card[data-ref]').first()).toBeVisible({ timeout: 15000 })
}

test.describe('icon style specimen', () => {
  test('shows the icon in every Phosphor style and in other packs, with credits', async ({ page }) => {
    watch(page, 'a visitor comparing the styles of one icon')
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('heart')
    for (const style of ['Regular', 'Thin', 'Light', 'Bold', 'Fill', 'Duotone']) {
      await expect(page.locator('.iss-card[data-ref^="ph:"] .iss-style', { hasText: new RegExp(`^${style}$`) })).toHaveCount(1)
    }
    await expect(page.locator('.iss-card[data-ref="ph:heart-bold"]')).toHaveAttribute('data-current', 'true')
    await expect(page.locator('.iss-card[data-ref="tabler:heart-filled"]')).toBeVisible()
    await expect(page.locator('.iss-credits')).toContainText('Phosphor by Phosphor Icons')
  })

  test('signed out, the SVG sheet downloads and names every variant', async ({ page }) => {
    watch(page, 'a signed-out visitor saving the sheet')
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page)
    const cards = await page.locator('.iss-card[data-ref]').count()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download SVG sheet' }).click(),
    ])
    expect(download.suggestedFilename()).toBe('heart-styles.svg')
    const text = await (await import('node:fs/promises')).readFile(await download.path(), 'utf8')
    expect(text).toMatch(/^<svg /)
    expect((text.match(/<g transform/g) || []).length).toBe(cards)
    expect(text).toContain('>Fill</text>')
    expect(text).toContain('>Phosphor</text>')
  })

  test('a free account sees the Pro mark and gets the upgrade dialog, not a file', async ({ page }) => {
    watch(page, 'a free designer asking for the PNG sheet')
    await signIn(page, { plan: 'free' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page)
    const png = page.getByRole('button', { name: /Download PNG sheet/ })
    await expect(png).toContainText('Pro')
    let downloaded = false
    page.on('download', () => { downloaded = true })
    await png.click()
    const dialog = page.getByRole('dialog', { name: 'Download the style sheet as a PNG' })
    await expect(dialog).toBeVisible()
    // The dialog keeps two copies of this link, one per breakpoint, and hides one; the role query sees only the shown one.
    await expect(dialog.getByRole('link', { name: 'See all plans' })).toHaveAttribute('href', '/plans')
    expect(downloaded).toBe(false)
  })

  test('Pro downloads the PNG sheet with no Pro mark', async ({ page }) => {
    watch(page, 'a Pro designer saving the PNG sheet')
    await signIn(page, { plan: 'pro' })
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page)
    const png = page.getByRole('button', { name: 'Download PNG sheet' })
    await expect(png).not.toContainText('Pro')
    const [download] = await Promise.all([page.waitForEvent('download'), png.click()])
    expect(download.suggestedFilename()).toBe('heart-styles.png')
    const bytes = await (await import('node:fs/promises')).readFile(await download.path())
    expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  // MUTATION: drop `!none` from the toolbar in IconStyleSpecimen.jsx and this fails.
  test('a name no pack draws says so, with a search and no download buttons', async ({ page }) => {
    watch(page, 'a visitor with a mistyped icon link')
    await page.setViewportSize({ width: 390, height: 664 })
    await answerIconifyBatches(page, () => null)
    await go(page, '/create/icons/nope-zz/styles')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No icon called “nope-zz”')
    await expect(page.getByRole('button', { name: /Download/ })).toHaveCount(0)
    const box = page.getByRole('main').getByRole('searchbox', { name: 'Search icons' })
    await expect(box).toBeInViewport()
    await box.fill('heart')
    await box.press('Enter')
    await expect(page).toHaveURL(/\/create\/icons\?.*q=heart/)
  })

  for (const width of [280, 320, 390, 768, 1440]) {
    test(`the export buttons share one row at ${width}px with no sideways scroll`, async ({ page }) => {
      watch(page, `the specimen sheet at ${width}px`)
      await page.setViewportSize({ width, height: 900 })
      await open(page)
      const boxes = await page.locator('.iss-toolbar .iss-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()))
      expect(boxes).toHaveLength(2)
      expect(Math.abs(boxes[0].top - boxes[1].top)).toBeLessThan(2)
      for (const b of boxes) expect(b.height).toBeGreaterThanOrEqual(36)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    })
  }
})
