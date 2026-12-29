import { test, expect } from './base.js'
import { go, watch, tintYours } from './helpers.js'

// A picker that grows after it opens (Enter adds the Recent row) must never
// grow over the control that opened it, whichever side it opened on.
for (const [width, height] of [[1440, 900], [768, 1024], [390, 844]]) {
  test(`Tint picker never covers its trigger after it grows at ${width}px`, async ({ page }) => {
    watch(page, 'designer editing a tint source')
    await page.setViewportSize({ width, height })
    await go(page, '/create/tint')

    const trigger = page.getByRole('button', { name: 'Pick your colour', exact: true })
    const picker = page.getByRole('dialog', { name: 'Pick your colour', exact: true })
    const hex = picker.locator('.cpk-hex')
    const overlap = () => page.evaluate(() => {
      const t = document.querySelector('[aria-label="Pick your colour"][aria-haspopup]').getBoundingClientRect()
      const p = document.querySelector('.cpk-pop').getBoundingClientRect()
      return Math.min(t.right, p.right) - Math.max(t.left, p.left) > 0
        && Math.min(t.bottom, p.bottom) - Math.max(t.top, p.top) > 0
    })

    await trigger.click()
    await expect(hex).toBeVisible()
    await hex.fill('#22c55e')
    await hex.press('Enter')
    // The Recent row now exists; give the layout a few frames to settle.
    await expect(picker.locator('.cpk-recents')).toBeVisible()
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
    expect(await overlap()).toBe(false)
    // The phone folds your step away while the sheet is up, so the pencil is read once it is shut.
    if (width === 390) await picker.locator('.cpk-close').click()
    await expect(trigger).toBeVisible()
  })
}

// The popover is portalled to the end of <body>, so the browser's own Tab order
// from it is wrong. It must behave like an inline disclosure: tabbing out of either
// end shuts it and lands on the next control or the pencil.
test('Tint picker hands Tab on to the control after its trigger, and Shift+Tab back to the trigger', async ({ page }) => {
  watch(page, 'keyboard user editing a tint source')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/tint')

  const trigger = page.getByRole('button', { name: 'Pick your colour', exact: true })
  const picker = page.getByRole('dialog', { name: 'Pick your colour', exact: true })
  // The control that follows the trigger in the document, outside the picker.
  const expectedNext = await trigger.evaluate(el => {
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
    const all = Array.from(document.querySelectorAll(sel)).filter(n => n.getClientRects().length > 0)
    const next = all[all.indexOf(el) + 1]
    return next.getAttribute('aria-label') || next.textContent.trim()
  })
  const focused = () => page.evaluate(() => {
    const el = document.activeElement
    return el === document.body ? '(focus lost)' : el.getAttribute('aria-label') || el.textContent.trim()
  })

  await trigger.click()
  await expect(picker).toBeVisible()
  await expect(picker.locator('.cpk-pad')).toBeFocused()
  // The panel's Close stands before the pad, so it takes two steps back to leave.
  await page.keyboard.press('Shift+Tab')
  await expect(picker.locator('.cpk-close')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(trigger).toBeFocused()

  await expect(picker).toHaveCount(0)
  await trigger.click()
  await expect(picker.locator('.cpk-pad')).toBeFocused()
  await picker.locator('.cpk-swatches').last().locator('button').last().focus()
  await page.keyboard.press('Tab')
  expect(await focused()).toBe(expectedNext)
  await expect(picker).toHaveCount(0)
  expect(await page.evaluate(() => !!document.activeElement.closest('.cpk-pop, .skip-link, [class*="skip"]'))).toBe(false)

  await trigger.click()
  await expect(picker).toBeVisible()
  await expect(picker.locator('.cpk-pad')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(picker).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

for (const width of [1440, 390]) {
  for (const theme of ['light', 'dark']) {
    test(`Tint picker hex stays tappable at ${width}px in ${theme}`, async ({ page }) => {
      watch(page, 'designer editing a tint source')
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
      await page.addInitScript(value => localStorage.setItem('vs-t', value), theme)
      await go(page, '/create/tint')

      const trigger = page.getByRole('button', { name: 'Pick your colour', exact: true })
      const picker = page.getByRole('dialog', { name: 'Pick your colour', exact: true })
      const hex = picker.locator('.cpk-hex')
      const source = page.getByRole('textbox', { name: /^Your colour, step \d+$/ })
      await trigger.click()
      await expect(hex).toBeVisible()
      await expect.poll(() => hex.evaluate(input => {
        const box = input.getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        return {
          topmost: hit === input || input.contains(hit),
          insideViewport: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
        }
      })).toEqual({ topmost: true, insideViewport: true })
      await hex.click()
      await expect(hex).toBeFocused()
      await hex.fill('#22c55e')
      await hex.press('Enter')
      // Behind the phone's sheet your step is folded away; the field is read once it is shut.
      if (width !== 390) await expect(source).toHaveValue('#22C55E')
      await expect(tintYours(page)).toHaveCSS('background-color', 'rgb(34, 197, 94)')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

      // The phone sheet's own way out is its Close button; Escape is the desktop popover's.
      if (width === 390) await picker.locator('.cpk-close').click()
      else await hex.press('Escape')
      await expect(picker).toHaveCount(0)
      await expect(trigger).toBeFocused()
      await expect(source).toHaveValue('#22C55E')
      await trigger.click()
      await expect(picker).toBeVisible()
      if (width === 390) {
        // The phone sheet has a clear scrim behind it: the first tap outside
        // lands on it and closes the sheet, it does not reach the page. Only after that is the field tappable again.
        await page.locator('.cpk-scrim').click({ position: { x: 10, y: 10 } })
        await expect(picker).toHaveCount(0)
        await expect(page.locator('.cpk-scrim')).toHaveCount(0)
        await source.click()
        await expect(source).toBeFocused()
      } else {
        // Wider screens draw no scrim, and the panel stays up while the scale is used:
        // the field takes the press and the pencil closes the panel again.
        await expect(page.locator('.cpk-scrim')).toHaveCount(0)
        await source.click()
        await expect(source).toBeFocused()
        await expect(picker).toBeVisible()
        await trigger.click()
        await expect(picker).toHaveCount(0)
        await expect(trigger).toBeFocused()
      }
    })
  }
}

