// Semantic Colour on a phone: the preview's first screen shows all four statuses in words, an open
// menu sheet holds Tab, and at 320 the Start from chevron stays inside its pill.
//
// Seam: /create/semantic-color in a real browser at phone sizes, read by element boxes and the keyboard.
//
// Seen to fail: on the code before this spec, the amber and blue badges sit below the preview's
// visible box, Tab past a sheet's last item closes it, and at 320 the chevron is outside the pill.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PATH = '/create/semantic-color'
const WORDS = { success: 'Ready', error: 'Text not sent', warning: 'Part on order', info: 'In progress' }
const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height } })
const startPill = (page) => page.locator('.stc-start')

for (const [width, height] of [[320, 568], [360, 640], [390, 600], [390, 664]]) {
  test.describe(`${width}x${height} · Semantic Colour on arrival`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('all four statuses are on the first screen, in words, and the preview ends above the dock', async ({ page }) => {
      watch(page, 'designer opening Semantic Colour on a short phone')
      await go(page, PATH)
      const scene = page.locator('.stc-frame-box .ss--app')
      await expect(scene).toBeVisible()
      const dock = page.locator('.tl-dock')
      await expect(async () => {
        const stage = await box(page.locator('.stc-frame-box .tp-stage').first())
        for (const [role, word] of Object.entries(WORDS)) {
          const badge = scene.locator(`.ss-bdg[data-role="${role}"]`)
          await expect(badge).toHaveText(word)
          const b = await box(badge)
          expect(b.height, `${word} is drawn`).toBeGreaterThan(0)
          expect(b.top, `${word} starts inside the preview`).toBeGreaterThanOrEqual(stage.top)
          expect(b.bottom, `${word} ends inside the preview`).toBeLessThanOrEqual(stage.bottom)
          expect(b.bottom, `${word} is above the dock`).toBeLessThanOrEqual((await box(dock)).top)
        }
        const floor = (await box(dock)).top
        for (const part of ['.ps-pick', '.ps-info']) {
          expect((await box(page.locator(`.stc-frame-box ${part}`))).bottom, `${part} is above the dock`).toBeLessThanOrEqual(floor)
        }
      }).toPass()
      expect((await box(page.locator('.stc-frame-box .ps-pick'))).height, 'the scene picker is a full touch target').toBeGreaterThanOrEqual(44)
    })
  })
}

test.describe('390 · Semantic Colour menu sheets', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  for (const [name, trigger] of [['Start from', '.stc-start'], ['Base step', '.stc-base-btn']]) {
    test(`${name}: Tab and Shift+Tab stay inside the sheet, and every way out returns to the button`, async ({ page }) => {
      watch(page, `keyboard user in the ${name} sheet on a phone`)
      await go(page, PATH)
      const button = page.locator(trigger)
      const sheet = page.getByRole('dialog', { name })
      const inside = () => page.evaluate(() => !!document.activeElement?.closest('.tl-sheet'))
      const open = async () => {
        await button.click()
        await expect(sheet).toBeVisible()
        await expect.poll(inside, { message: 'focus moves into the sheet' }).toBe(true)
      }

      await open()
      await expect(sheet).toHaveAttribute('aria-modal', 'true')
      const stops = await sheet.locator('button').count()
      for (const key of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i <= stops; i += 1) {
          await page.keyboard.press(key)
          expect(await inside(), `${key} ${i + 1} stays in the sheet`).toBe(true)
        }
      }

      const ways = {
        Escape: () => page.keyboard.press('Escape'),
        'the X': () => sheet.getByRole('button', { name: 'Close' }).click(),
        'the scrim': () => page.locator('.tl-sheet-scrim').click({ position: { x: 10, y: 10 } }),
        'picking an item': () => sheet.locator('.stc-mi').nth(1).click(),
      }
      for (const [way, close] of Object.entries(ways)) {
        if (!(await sheet.isVisible())) await open()
        await close()
        await expect(sheet, `${way} closes the sheet`).toHaveCount(0)
        await expect(button, `${way} returns focus to the button`).toBeFocused()
      }
    })
  }
})

test.describe('390 · a menu sheet over the Roles sheet', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('a tap on its scrim closes the menu and leaves Roles open', async ({ page }) => {
    watch(page, 'designer closing a role menu by tapping outside it')
    await go(page, PATH)
    await page.getByRole('button', { name: 'Roles', exact: true }).click()
    const roles = page.locator('.stc-sheet')
    await roles.locator('.stc-rb-toggle').first().click()
    await roles.locator('.stc-menu button').first().click()
    await expect(page.locator('.tl-sheet')).toBeVisible()
    await page.locator('.tl-sheet-scrim').click({ position: { x: 10, y: 10 } })
    await expect(page.locator('.tl-sheet')).toHaveCount(0)
    await expect(roles, 'Roles stays open').toBeVisible()
  })
})

test.describe('320 · the Start from pill', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })

  test('the chevron and every set name, and Custom, fit inside the pill', async ({ page }) => {
    watch(page, 'designer reading the Start from pill on a narrow phone')
    await go(page, PATH)
    await expect(startPill(page)).toBeVisible()
    const names = ['Balanced', 'Material', 'Vivid', 'Cool', 'Warm', 'Apple', 'Tailwind', 'Custom']
    for (const name of names) {
      // The page's own names, written into the pill: the fit is what is measured here.
      const over = await startPill(page).evaluate((pill, text) => {
        const value = pill.querySelector('.stc-pill-v')
        value.textContent = text
        const p = pill.getBoundingClientRect()
        return [...pill.children].filter((c) => {
          const r = c.getBoundingClientRect()
          return r.left < p.left || r.right > p.right || r.top < p.top || r.bottom > p.bottom
        }).map((c) => c.getAttribute('class'))
      }, name)
      expect(over, `${name}: nothing spills out of the pill`).toEqual([])
    }
  })
})

test.describe('1440 · Semantic Colour menus stay popovers', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Start from opens a popover that is not modal and closes when Tab leaves it', async ({ page }) => {
    watch(page, 'keyboard user in the Start from popover on a desktop')
    await go(page, PATH)
    await startPill(page).click()
    const pop = page.getByRole('dialog', { name: 'Start from' })
    await expect(pop).toBeVisible()
    expect(await pop.getAttribute('aria-modal')).toBeNull()
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.stc-pop'))).toBe(true)
    await page.keyboard.press('Shift+Tab')
    await expect(pop).toHaveCount(0)
  })
})
