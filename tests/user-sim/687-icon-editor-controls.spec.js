// ICON EDITOR: THE CONTROLS COME FIRST, AND NOTHING IS CUT OR COVERED ON A PHONE.
//
// Colour is on screen as the editor opens, the settings area never shrinks as a
// phone screen gets taller, the jump tabs and size chips fit, the previewed icon
// and the size samples are clear of what sits beside them, the caption says when
// the size is the PNG's, and a failed PNG says what happened.
//
// MUTATIONS (each makes a test below go red):
//   - IconLibrary.jsx: put StylesSection/AltsSection back above the Colour block
//     -> "Colour is on screen" goes red.
//   - icon-editor.css: in the max-height:798px block, `.ied-cell-s{height:56px;gap:4px;
//     padding-bottom:4px}` -> "48px sample stays clear of its label" goes red.
//   - IconLibrary.jsx, the caption: always 'Exports' -> "names the PNG" goes red.
//   - IconLibrary.jsx, handleDownload: `failed` no longer dispatches the toast
//     -> "a failed PNG" goes red.
//   - icon-editor.css: delete `.ied-sty .ied-lblrow{align-items:center}`
//     -> "the Styles heading" goes red.
// Guards for faults already mended on this build:
//   - icon-editor.css: `.ied-jb{flex:none;padding:0 24px}` -> "jump tabs" goes red.
//   - icon-editor.css, max-width:389px: delete `.ied-cell-s{width:48px}` and set
//     `.ied-cell-s--custom{width:88px}` -> "size chips fit" goes red.
//   - icon-editor.css: `.ied-grounds{gap:40px}` -> "swatches" goes red.
//   - icon-editor.css: `.ied:not([data-kb]) .ied-card{height:max(72px,calc(2 * (100dvh - 587px)))}`
//     in the max-height:798px block and no other change -> "never shrinks" goes red.
import { test, expect } from './base.js'
import { go, pickIconPack, signIn, watch } from './helpers.js'

const PERSONA = 'someone recolouring an icon and taking it away'

// Phosphor's arrow has a Styles section; Lucide's is a line icon, so it has all five jump tabs.
async function openEditor(page, { width, height, plan = null, pack = 'ph' }) {
  await page.setViewportSize({ width, height })
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  await pickIconPack(page, pack)
  await page.getByLabel('Search icons').first().fill('arrow-right')
  const cell = page.locator(`.ic[data-ic="${pack}|arrow-right|"]`)
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-cell-s[data-s="48"]')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('#ied-sec-colour .ied-chips')).toBeVisible({ timeout: 20_000 })
  // The dialog opens with a scale or a slide; measure once the finite animations are done.
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime))
    .map((a) => a.finished.catch(() => {}))))
}

const box = (page, selector) => page.locator(selector).first().boundingBox()

for (const plan of [null, 'free', 'pro']) {
  for (const [width, height] of [[1440, 900], [390, 664]]) {
    test(`Colour is on screen on opening, ${plan || 'signed out'} at ${width}x${height}`, async ({ page }) => {
      watch(page, PERSONA)
      await openEditor(page, { width, height, plan })
      const [colour, scroller] = [await box(page, '#ied-sec-colour .ied-chips'), await box(page, '#ied-scroll')]
      expect(colour.y).toBeGreaterThanOrEqual(scroller.y - 1)
      expect(colour.y + colour.height).toBeLessThanOrEqual(scroller.y + scroller.height + 1)
      // The styles are still there, after the controls in reading and tab order.
      await expect(page.locator('#ied-sec-styles')).toHaveCount(1)
      expect(await page.evaluate(() => Boolean(document.getElementById('ied-sec-rotate')
        .compareDocumentPosition(document.getElementById('ied-sec-styles')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true)
    })
  }
}

for (const width of [390, 360]) {
  test(`the settings area never shrinks as a ${width} wide screen gets taller`, async ({ page }) => {
    watch(page, PERSONA)
    await openEditor(page, { width, height: 560 })
    let last = 0
    for (const height of [560, 600, 640, 664, 699, 700, 726, 727, 798, 799, 844, 918, 919, 932]) {
      await page.setViewportSize({ width, height })
      // The sheet follows the visible height a frame after the screen changes.
      await expect.poll(() => page.evaluate(() => {
        const el = document.querySelector('[style*="--ied-vh"]')
        return el ? Math.round(parseFloat(el.style.getPropertyValue('--ied-vh')) * 100) : -1
      })).toBe(height)
      const { height: h } = await box(page, '#ied-scroll')
      expect(h, `settings height at ${width}x${height}`).toBeGreaterThanOrEqual(last - 1)
      if (height === 600 || height === 664) expect(h).toBeGreaterThanOrEqual(200)
      last = h
    }
  })
}

for (const [width, height] of [[390, 664], [390, 600], [360, 640], [320, 640]]) {
  test(`jump tabs and size chips fit whole at ${width}x${height}`, async ({ page }) => {
    watch(page, PERSONA)
    await openEditor(page, { width, height, pack: 'lucide' })
    await expect(page.locator('.ied-jb')).toHaveCount(5)
    for (const row of ['.ied-jump', '.ied-sizes-rail']) {
      const over = await page.locator(row).evaluate((el) => {
        const r = el.getBoundingClientRect()
        const kids = [...el.children].map((c) => c.getBoundingClientRect())
        return Math.max(r.left - Math.min(...kids.map((k) => k.left)), Math.max(...kids.map((k) => k.right)) - r.right)
      })
      expect(over, `${row} cuts something off`).toBeLessThanOrEqual(1)
    }
  })

  test(`the swatches clear the icon and the 48px sample stays clear of its label at ${width}x${height}`, async ({ page }) => {
    watch(page, PERSONA)
    await openEditor(page, { width, height })
    const [icon, grounds] = [await box(page, '.ied-ground'), await box(page, '.ied-grounds')]
    const apart = icon.x + icon.width <= grounds.x || grounds.x + grounds.width <= icon.x
      || icon.y + icon.height <= grounds.y || grounds.y + grounds.height <= icon.y
    expect(apart, 'the background swatches cover the icon').toBe(true)
    const art = await box(page, '.ied-cell-s[data-s="48"] svg')
    const label = await box(page, '.ied-cell-s[data-s="48"] .ied-sz-n')
    expect(art.y + art.height, 'the 48px sample runs into its label').toBeLessThanOrEqual(label.y + 0.5)
  })
}

test('the caption names the PNG when its size is not the chosen one', async ({ page }) => {
  watch(page, PERSONA)
  await openEditor(page, { width: 1440, height: 900, plan: 'pro' })
  await page.locator('.ied-cell-s[data-s="48"]').click()
  await expect(page.locator('.ied-cap')).toHaveText('Drawn large to inspect. Exports at 48px.')
  await page.getByRole('button', { name: 'Download formats', exact: true }).click()
  await page.getByRole('menuitemradio').filter({ hasText: /^PNG 96px/ }).click()
  await expect(page.locator('.ied-cap')).toHaveText('Drawn large to inspect. The 2x PNG exports at 96px.')
  await expect(page.locator('.ied-cell-s[data-s="48"]')).toHaveAttribute('aria-checked', 'true')
})

test('a failed PNG says what happened and can be retried', async ({ page }) => {
  watch(page, PERSONA)
  await openEditor(page, { width: 1440, height: 900, plan: 'pro' })
  await page.route((url) => url.href.includes('export=glyph'), (route) => route.fulfill({ status: 500, body: '{}' }))
  await page.getByRole('button', { name: 'Download formats', exact: true }).click()
  await page.getByRole('menuitemradio').filter({ hasText: /^PNG/ }).first().click()
  await expect(page.locator('.toast-error')).toContainText('Couldn’t make the PNG. Try again, or pick SVG.')
  await expect(page.getByRole('button', { name: /^Retry download PNG/ })).toBeEnabled()
})

test('the Styles heading keeps clear of the line under it at 1440x900', async ({ page }) => {
  watch(page, PERSONA)
  await openEditor(page, { width: 1440, height: 900 })
  const head = await box(page, '#ied-sty-label')
  const note = await box(page, '.ied-sty .ied-note')
  expect(note.y - (head.y + head.height), 'room between the heading and its note').toBeGreaterThanOrEqual(4)
})
