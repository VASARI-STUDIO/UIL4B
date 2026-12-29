// GRADIENT ON A PHONE: SMALL FAULTS.
//
// 1. One Copy says "Copied" once: on the button, with one hidden status for a screen reader and no
//    toast. A refused clipboard says so once, with the way to the code.
// 2. In the full preview on a narrow phone, the scene picker shows the scene's name.
// 3. Opening "Random settings" on a short phone does not scroll the page.
// 4. In the phone preview, the text check's panel leaves "More below" free to tap.
// 5. A stop added with + takes its place in the list, and Start and End name the outer stops.
//
// 6. The page's own gradient passes the text check, seen whole, with nothing drawn over the headline.
// 7. The stop rail stays above the bottom row, and Random settings and Stops carry different icons.
//
// BREAK: pass no `quiet` from copyCode (test 1 sees a toast); drop the narrow-dock rule in
// gradient-preview-dialog.css (test 2); drop preventScroll on the tray's focus (test 3); set MORE_BAND to 0
// in GradientPreviewDialog.jsx (test 4); append the new stop in addStopAt (test 5);
// drop `flex: 1 0 auto` from .gp-hero (test 6); put the phone stage's floor back to 160 (test 7).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openRandomSettings, startLinear } from './gradient-controls.js'

test.beforeEach(({ page }) => startLinear(page))

// White text cannot read anywhere on this one.
const PALE = { type: 'Linear', angle: 120, space: 'oklch', source: 'own', stops: [{ color: '#FFD9A0', position: 0 }, { color: '#FFF3C4', position: 100 }] }

const arrive = async (page, who) => {
  watch(page, who)
  await go(page, '/create/gradient')
  await expect(page.locator('.grd-stage')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('Gradient copy on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] })

  test('one tap says Copied once, with no toast', async ({ page }) => {
    await arrive(page, 'a designer copying CSS on a phone')
    await page.locator('.grd-dock-copy').click()
    await expect(page.locator('.grd-dock-copy')).toHaveText('Copied')
    await expect(page.locator('.grd-copy-note')).toHaveCount(1)
    await expect(page.locator('.grd-copy-note')).toHaveText('Copied')
    await expect(page.locator('.toast').filter({ hasText: 'Copied' })).toHaveCount(0)
  })

  test('with the code sheet open, only the sheet button says Copied', async ({ page }) => {
    await arrive(page, 'a designer copying CSS from the code sheet')
    await page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'See the code' }).click()
    await page.locator('.grd-sheet-foot').getByRole('button', { name: /^Copy/ }).click()
    await expect(page.locator('.grd-copy-note')).toHaveText('Copied')
    await expect(page.locator('.grd-sheet-foot').getByRole('button')).toHaveText('Copied')
    await expect(page.locator('.grd-dock-copy'), 'the bottom row is away while the sheet is up').toHaveCount(0)
    await expect(page.locator('.toast').filter({ hasText: 'Copied' })).toHaveCount(0)
  })

  test('a refused clipboard says so once and offers the code', async ({ page }) => {
    await arrive(page, 'a designer whose browser refuses the clipboard')
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refused')) }, configurable: true })
      document.execCommand = () => false
    })
    await page.locator('.grd-dock-copy').click()
    await expect(page.locator('.grd-msg-text')).toHaveText('Couldn’t copy. Copy it from the code.')
    await expect(page.locator('.toast.show'), 'one message, not two').toHaveCount(0)
    await page.getByRole('button', { name: 'See the code' }).click()
    await expect(page.locator('.grd-sheet .grd-code-text')).toBeVisible()
    await page.locator('.grd-sheet-foot').getByRole('button', { name: /^Copy/ }).click()
    await expect(page.locator('.grd-msg-text')).toHaveText('Couldn’t copy. Select the code.')
  })
})

for (const [w, h] of [[390, 664], [390, 600], [360, 640], [320, 568], [568, 320], [667, 375]]) {
  test.describe(`Gradient text check at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    test('the fixes sit in the dock: nothing covers the headline and no button moves', async ({ page }) => {
      await page.addInitScript((g) => localStorage.setItem('vs-current-design', JSON.stringify({ gradient: g })), PALE)
      await arrive(page, 'a designer scrolling the hero preview')
      await page.getByRole('button', { name: /^Preview/ }).first().click()
      // The default passes, so load one that fails: only then is there anything to fix.
      const fix = page.locator('.gpv').getByRole('button', { name: 'Fix text' })
      await expect(fix).toBeVisible()
      await expect(page.locator('.gpv-tag')).toHaveCount(0)
      const at = (el) => el.evaluate((node) => { const b = node.getBoundingClientRect(); return [b.left, b.top].map(Math.round) })
      const start = await at(fix)
      await fix.click()
      const done = page.locator('.gpv').getByRole('button', { name: 'Done' })
      const scrim = page.locator('.gpv-dockfixes').getByRole('button', { name: 'Add scrim' })
      const spot = await at(scrim)
      expect(await at(done), 'Done is where Fix text was').toEqual(start)
      await scrim.click()
      await expect(page.locator('.gpv .ps-foot, .gpv').getByText(/Hero text [\d.]+:1$/).first()).toBeVisible()
      expect(await at(done), 'Done stays put').toEqual(start)
      expect(await at(scrim), 'Add scrim stays put').toEqual(spot)
      await expect(page.locator('.gpv-tag'), 'nothing is laid over the hero').toHaveCount(0)
      const dock = await page.locator('.gpv .ps-dock').evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(dock, 'the dock fits').toBeLessThanOrEqual(1)
      const more = page.locator('.gpv').getByRole('button', { name: 'Scroll the preview down' })
      // Upright, the hero fits its stage and there is nothing below. On its side it scrolls, and the button shows.
      if (h > w) { await expect(more).toHaveCount(0); return }
      await expect(more).toBeVisible()
      const free = () => more.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return [.1, .5, .9].every((x) => [.1, .5, .9].every((y) => el.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y))))
      })
      await expect.poll(free, { message: 'the whole button takes a tap' }).toBe(true)
      // Escape closes the fixes first, not the whole preview.
      await scrim.focus()
      await page.keyboard.press('Escape')
      await expect(fix).toBeFocused()
      expect(await at(fix)).toEqual(start)
    })
  })
}

test.describe('Gradient stop list', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a new stop is listed where it sits, between Start and End', async ({ page }) => {
    await arrive(page, 'a designer adding a stop')
    const at = () => page.locator('.grd-side').getByRole('textbox', { name: /^Stop \d+ position$/ }).evaluateAll((all) => all.map((el) => parseFloat(el.value)))
    const before = await at()
    await page.locator('.grd-side').getByRole('button', { name: 'Add a stop' }).first().click()
    await expect.poll(async () => (await at()).length).toBe(before.length + 1)
    const now = await at()
    expect(now).toEqual([...now].sort((a, b) => a - b))
    const names = await page.locator('.grd-side .grd-st-role').allTextContents()
    expect(names.indexOf('End') === -1 || names.indexOf('End') === names.length - 1, `End is last: ${names}`).toBe(true)
  })
})

for (const [w, h] of [[360, 640], [320, 568]]) {
  test.describe(`Gradient preview at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    test('the scene picker shows the scene name in full', async ({ page }) => {
      await arrive(page, 'a designer choosing a preview scene')
      await page.getByRole('button', { name: /^Preview/ }).first().click()
      const name = page.locator('.gpv .ps-pick-n')
      await expect(name).toHaveText('Hero')
      const cut = await name.evaluate((e) => e.scrollWidth - e.clientWidth)
      const width = await name.evaluate((e) => e.getBoundingClientRect().width)
      expect(width, 'the name has room').toBeGreaterThan(20)
      expect(cut, 'the name is not cut off').toBeLessThanOrEqual(1)
    })
  })
}

test.describe('Gradient Random settings at 390x560', () => {
  test.use({ viewport: { width: 390, height: 560 }, hasTouch: true, isMobile: true })

  test('opening it does not scroll the page', async ({ page }) => {
    await arrive(page, 'a designer opening Random settings on a short phone')
    await openRandomSettings(page)
    await expect(page.locator('.grd-sheet .grd-rs')).toBeVisible()
    expect(await page.evaluate(() => Boolean(document.activeElement.closest('.grd-sheet'))), 'focus is in the sheet').toBe(true)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })
})

for (const [w, h, touch] of [[320, 568, true], [360, 640, true], [390, 664, true], [1440, 900, false]]) {
  test.describe(`Gradient default preview at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch })

    test('the default passes its own text check and fills the stage', async ({ page }) => {
      await arrive(page, 'a designer opening the preview for the first time')
      await page.getByRole('button', { name: /^Preview/ }).first().click()
      const dialog = page.getByRole('dialog', { name: 'Gradient preview' })
      await expect(dialog.locator('.ps-flag.is-ok').first()).toContainText('Hero text')
      await expect(dialog.getByRole('button', { name: 'Fix text' })).toHaveCount(0)
      // The stage is fitted a frame or two after the text check first reports.
      const measure = () => dialog.evaluate((el) => {
        const hero = el.querySelector('.gp-hero').getBoundingClientRect()
        const stage = el.querySelector('.tp-fitted').getBoundingClientRect()
        const h1 = el.querySelector('.gp-hero h1').getBoundingClientRect()
        const tag = el.querySelector('.gpv-tag')?.getBoundingClientRect()
        return { gap: stage.bottom - hero.bottom, covered: Boolean(tag && tag.top < h1.bottom && tag.bottom > h1.top) }
      })
      await expect.poll(async () => (await measure()).gap, { message: 'blank space under the hero' }).toBeLessThan(2)
      const left = await measure()
      expect(left.covered, 'the result covers the headline').toBe(false)
    })
  })
}

for (const [w, h] of [[320, 568], [360, 560], [390, 600]]) {
  test.describe(`Gradient first view at ${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })

    test('the stop rail is clear of the bottom row and the page does not scroll', async ({ page }) => {
      await arrive(page, 'a designer on a short phone')
      const gap = () => page.evaluate(() => {
        const rail = [...document.querySelectorAll('.grd-stage ~ *')].map((n) => n.getBoundingClientRect()).filter((r) => r.height)
        return document.querySelector('.grd-modes').getBoundingClientRect().top - Math.max(...rail.map((r) => r.bottom))
      })
      await expect.poll(gap, { message: 'room between the rail and the bottom row' }).toBeGreaterThanOrEqual(0)
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1)
    })
  })
}

test.describe('Gradient toolbar icons on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('Random settings and Stops do not share an icon', async ({ page }) => {
    await arrive(page, 'a designer telling two buttons apart')
    const art = (name) => page.locator(name).locator('svg').first().innerHTML()
    expect(await art('.grd-pbar-tune')).not.toBe(await art('.grd-sheet-pill'))
  })
})
