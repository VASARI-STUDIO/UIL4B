// REMOVING A COLOUR ON A PHONE.
//
// 1. Remove shows under the colour bar, 44 high, in every type, and takes
//    the chosen colour away. Undo follows at once and puts it back, chosen again.
// 2. At two colours Remove stays, dimmed, and says why.
// 3. The colour picker hides the bar, so it carries its own Remove.
// 4. Every × in the list can be seen: a hidden one used to work.
// 5. A swipe across the line adds no colour; a tap on it adds one, and a hold adds one to drag.
// 6. Two quick presses keep one Undo, which brings everything back.
// 7. Another change takes the Undo message away.
//
// BREAK: drop chosenRow (1, 2); drop pickRemove (3); drop the opacity rule at the end of
// gradient-touch.css (4); let a touch add at once in pictureDown (5); drop `undo` from the refusal (6); drop the removedRef effect (7).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { startLinear } from './gradient-controls.js'

test.beforeEach(({ page }) => startLinear(page))

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

const stops = (page) => page.locator('.grd-handle, .grd-points button')
const bar = (page) => page.locator('.grd-chosen .grd-rm')
const press = async (page, target) => {
  const r = await target.boundingBox()
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
}
const arrive = async (page, who) => {
  watch(page, who)
  await go(page, '/create/gradient')
  await expect(page.locator('.grd-stage')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(stops(page)).toHaveCount(3)
}

for (const type of ['Linear', 'Radial', 'Conic', 'Mesh']) {
  test(`${type}: Remove is under the bar, works, and Undo puts the colour back`, async ({ page }) => {
    await arrive(page, 'a person taking a colour out on a phone')
    if (type !== 'Linear') {
      await page.locator('.grd-m--shape').tap()
      await page.getByRole('button', { name: type, exact: true }).tap()
      await page.getByRole('button', { name: 'Close controls' }).tap()
      await expect(page.locator('.grd-sheet')).toHaveCount(0)
    }
    await expect(bar(page)).toBeInViewport({ ratio: 1 })
    const r = await bar(page).boundingBox()
    const name = await bar(page).getAttribute('aria-label')
    expect(r.height).toBeGreaterThanOrEqual(44)
    expect(r.width).toBeGreaterThanOrEqual(44)
    await press(page, bar(page))
    await expect(stops(page)).toHaveCount(2)
    const said = page.locator('.grd-pmsg')
    await expect(said).toContainText('Removed #')
    await press(page, said.getByRole('button', { name: 'Undo' }))
    await expect(stops(page)).toHaveCount(3)
    await expect(bar(page)).toHaveAttribute('aria-label', name)
  })
}

test('at two colours Remove says why', async ({ page }) => {
  await arrive(page, 'a person at the last two colours')
  await press(page, bar(page))
  await expect(stops(page)).toHaveCount(2)
  await expect(bar(page)).toHaveAttribute('aria-disabled', 'true')
  await press(page, bar(page))
  await expect(page.locator('.grd-pmsg')).toContainText('A gradient needs at least two stops')
  await expect(stops(page)).toHaveCount(2)
})

test('the colour picker has its own Remove, and closes after it', async ({ page }) => {
  await arrive(page, 'a person who opened the colour first')
  await press(page, page.locator('.grd-tag'))
  await expect(page.locator('.grd-sheet--pick')).toBeVisible()
  await press(page, page.locator('.grd-sheet .grd-rm'))
  await expect(page.locator('.grd-sheet')).toHaveCount(0)
  await expect(stops(page)).toHaveCount(2)
})

test('with the list open, every × can be seen', async ({ page }) => {
  await arrive(page, 'a person in the list of colours')
  await page.getByRole('button', { name: 'Stops', exact: true }).tap()
  const crosses = page.locator('.grd-st .grd-stop-x')
  await expect(crosses).toHaveCount(3)
  for (const x of await crosses.all()) await expect(x).toHaveCSS('opacity', '1')
})

test('a swipe across the line adds nothing; a tap or a hold adds one', async ({ page }) => {
  await arrive(page, 'a person swiping on the picture')
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const disc = await page.locator('.grd-stage .grd-disc').nth(1).boundingBox()
  // 55 down the 160 degree line from the middle colour.
  const at = { x: disc.x + disc.width / 2 + 55 * Math.tan(Math.PI / 9), y: disc.y + disc.height / 2 + 55 }
  const drag = async (wait) => {
    await touch('touchStart', at.x, at.y)
    await page.waitForTimeout(wait)
    // At a finger's pace: Chrome ignores the tap that follows an instant fling.
    for (let i = 1; i <= 16; i++) {
      await touch('touchMove', at.x + i * 1.5, at.y + i * 2.5)
      await page.waitForTimeout(25)
    }
    await page.waitForTimeout(200)
    await touch('touchEnd')
  }
  await drag(0)
  await expect(page.locator('.grd-m--shape')).not.toHaveAttribute('aria-label', 'Shape, Linear 160 degrees')
  await expect(stops(page)).toHaveCount(3)
  await page.getByRole('button', { name: /^Undo/ }).first().tap()
  await expect(page.locator('.grd-m--shape')).toHaveAttribute('aria-label', 'Shape, Linear 160 degrees')
  await page.touchscreen.tap(at.x, at.y)
  await expect(stops(page)).toHaveCount(4)
  await page.getByRole('button', { name: /^Undo/ }).first().tap()
  await expect(stops(page)).toHaveCount(3)
  await drag(450)
  await expect(stops(page)).toHaveCount(4)
})

test('two quick presses keep one Undo that brings everything back', async ({ page }) => {
  await arrive(page, 'a person who pressed twice')
  const undo = page.locator('.grd-pmsg').getByRole('button', { name: 'Undo' })
  await press(page, bar(page))
  await press(page, bar(page))
  await expect(page.locator('.grd-pmsg')).toContainText(/Removed .+\. A gradient needs at least two stops/)
  await press(page, undo)
  await expect(stops(page)).toHaveCount(3)
  await expect(page.locator('.grd-pmsg')).toContainText('Back to the previous gradient')
  await expect(bar(page)).toBeFocused()
  await go(page, '/create/gradient?gs=0F0F10-0_2A60E8-25_FF6A3D-50_FF2E93-75_E9FF64-100&gt=linear&ga=160&gi=oklch&src=link')
  await expect(stops(page)).toHaveCount(5)
  await press(page, bar(page))
  await expect(stops(page)).toHaveCount(4)
  await press(page, bar(page))
  await expect(page.locator('.grd-pmsg')).toContainText('Removed 2 colours')
  await press(page, undo)
  await expect(stops(page)).toHaveCount(5)
})

test('another change takes the Undo message away', async ({ page }) => {
  await arrive(page, 'a person who moved on')
  await press(page, bar(page))
  const undo = page.locator('.grd-pmsg').getByRole('button', { name: 'Undo' })
  await expect(undo).toBeVisible()
  await page.getByRole('button', { name: 'Random', exact: true }).first().tap()
  await expect(undo).toHaveCount(0)
})

for (const [width, height] of [[390, 664], [320, 568]]) {
  test(`at ${width} wide with twelve colours, each handle is still the one under the thumb`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'a person with a full gradient')
    const all = Array.from({ length: 12 }, (_, i) => `${['0F0F10', '2A60E8', 'FF6A3D', 'E9FF64'][i % 4]}-${Math.round(i * 100 / 11)}`).join('_')
    await go(page, `/create/gradient?gs=${all}&gt=linear&ga=160&gi=oklch&src=link`)
    const handles = page.locator('.grd-handle')
    await expect(handles).toHaveCount(12)
    await expect(bar(page)).toBeInViewport({ ratio: 1 })
    const right = await handles.evaluateAll((els) => els.filter((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }).length)
    expect(right).toBe(12)
  })
}

// BREAK: show the Removed message on phones only again.
test.describe('on a computer', () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false })

  test('removing a colour says so, and Undo puts it back', async ({ page }) => {
    await arrive(page, 'a person taking a colour out with a mouse')
    await page.locator('.grd-st .grd-stop-x').nth(1).click()
    await expect(stops(page)).toHaveCount(2)
    const said = page.locator('.grd-msg')
    await expect(said).toContainText('Removed #')
    await said.getByRole('button', { name: 'Undo' }).click()
    await expect(stops(page)).toHaveCount(3)
  })

  // BREAK: let the message leave on its timer while Undo holds the keyboard.
  test('the message waits while the keyboard is on Undo', async ({ page }) => {
    await page.clock.install()
    await arrive(page, 'a person reaching Undo by keyboard')
    await page.locator('.grd-st .grd-stop-x').nth(1).click()
    const undo = page.locator('.grd-msg').getByRole('button', { name: 'Undo' })
    await undo.focus()
    await page.clock.runFor(20000)
    await expect(undo).toBeFocused()
    await undo.evaluate((el) => el.blur())
    await page.mouse.move(5, 5)
    await page.clock.runFor(9000)
    await expect(undo).toHaveCount(0)
  })
})
