// /create/gradient: every committed edit can be undone and redone (the Undo and Redo buttons,
// Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y), and the tool works under a finger at 390 and 768.
//
//   1. At 1440: a handle drag is one step however many pointer moves it takes, a hex edit on one
//      stop and then on another are two steps, adding a stop (press the rail) and removing one
//      (drag it well below the rail) each undo and redo, a new edit empties Redo, Ctrl+Z and
//      Ctrl+Shift+Z work off a field and not inside the hex field, and ten edits take ten Undos.
//   2. At 390 and 768 in a touch context: the controls a finger reaches are at least 44px, the
//      rail and its handles have touch-action: none, nothing runs sideways, and a finger drag of
//      a handle moves the stop without scrolling the page and is one undo step. Under 1100px
//      Undo and Redo sit in the More menu.
//
// Retired with the old page: the angle wheel and the interpolation switch as undo steps (the
// Shape section's Angle and Type are covered by the capabilities spec), the "Add a stop" and
// "Remove stop N" buttons, the docked bar and its bottom inset, the screenshot the old spec wrote.
//
// MUTATIONS (each turns the tests named red):
//   useGradientState.js edit(): `const burst = !!key && key === h.key` -> `const burst = false`
//       -> "a handle drag is one step ..."
//   Toolbar.jsx: the Undo button's onClick `onUndo` -> a no-op
//       -> every test that presses Undo
//   GradientUseFirst.jsx key handler: drop `if (typing) return`
//       -> "Ctrl+Z inside the hex field ..."
//   Rail.jsx onUp: drop `if (d.off && !cancelled) actions.removeStop(d.id)`
//       -> "adding and removing a stop ..."
//   gradient-use.css .gu-rail: touch-action:none -> auto
//       -> "the rail and the handles have touch-action: none ..."
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { handles, hexField, isPhone, openGradient, rail, randomButton, redoButton, saveButton, showTab, stopHexes, undoButton } from './gradient-controls.js'

const selectStop = (page, n) => rail(page).locator(`[aria-label^="Stop ${n} of "]`).focus()
const moreButton = (page) => page.getByRole('button', { name: 'More', exact: true })

/** What is on screen: every stop's number, colour and place. */
const look = (page) => stopHexes(page)

/** Press Undo or Redo: its toolbar button from 1100px up, else the same row in the More menu. */
async function step(page, which) {
  const direct = which === 'Undo' ? undoButton(page) : redoButton(page)
  if (await direct.isVisible()) {
    await direct.click()
    return
  }
  await moreButton(page).click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: which, exact: true }).click()
}

/** Press a handle and drag it by (dx, dy) in six moves. */
async function dragHandle(page, n, dx, dy = 0) {
  const box = await rail(page).locator(`[aria-label^="Stop ${n} of "]`).boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(x + (dx * i) / 6, y + (dy * i) / 6)
  await page.mouse.up()
}

/** Press the middle of the rail: a new stop, second by position. */
async function addStopInMiddle(page) {
  const box = await rail(page).boundingBox()
  await rail(page).click({ position: { x: box.width / 2, y: box.height / 2 } })
  await expect(handles(page)).toHaveCount(3)
}

test.describe('Undo and Redo for every edit, at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a handle drag is one step, however many pointer moves it takes', async ({ page }) => {
    watch(page, 'a designer nudging a stop by hand')
    await openGradient(page, { use: 'hero' })
    await expect(undoButton(page), 'nothing to undo yet').toBeDisabled()
    const start = await look(page)
    await dragHandle(page, 2, -150)
    const moved = await look(page)
    expect(moved[1].p, 'the drag moved the second stop left').toBeLessThan(start[1].p)
    await undoButton(page).click()
    expect(await look(page), 'one Undo undoes the whole drag').toEqual(start)
    await expect(undoButton(page), 'and there was only that one step').toBeDisabled()
    await redoButton(page).click()
    expect(await look(page), 'Redo puts the drag back').toEqual(moved)
    await expect(redoButton(page)).toBeDisabled()
  })

  test('a hex edit on one stop and a hex edit on another are two steps', async ({ page }) => {
    watch(page, 'a designer changing two colours')
    await openGradient(page, { use: 'hero' })
    const start = await look(page)
    await selectStop(page, 1)
    await hexField(page).fill('#2F6BFF')
    await expect(handles(page).first()).toHaveAttribute('aria-label', /#2F6BFF/)
    const afterFirst = await look(page)
    await selectStop(page, 2)
    await hexField(page).fill('#E0784E')
    await expect(handles(page).nth(1)).toHaveAttribute('aria-label', /#E0784E/)
    const afterSecond = await look(page)
    await undoButton(page).click()
    expect(await look(page), 'Undo takes the second colour back first').toEqual(afterFirst)
    await undoButton(page).click()
    expect(await look(page), 'then the first').toEqual(start)
    await redoButton(page).click()
    await redoButton(page).click()
    expect(await look(page), 'two Redos return to the end').toEqual(afterSecond)
    await expect(redoButton(page)).toBeDisabled()
  })

  test('adding and removing a stop', async ({ page }) => {
    watch(page, 'a designer adding then removing a stop')
    await openGradient(page, { use: 'hero' })
    const start = await look(page)
    await addStopInMiddle(page)
    const added = await look(page)
    expect(added).toHaveLength(3)
    // Drag the new stop well below the rail: it comes out.
    await dragHandle(page, 2, 0, 90)
    await expect(handles(page)).toHaveCount(2)
    expect(await look(page), 'the stop is gone and the others are as they were').toEqual(start)
    await undoButton(page).click()
    expect(await look(page), 'Undo puts the removed stop back').toEqual(added)
    await undoButton(page).click()
    expect(await look(page), 'Undo takes the added stop away').toEqual(start)
    await expect(undoButton(page)).toBeDisabled()
    await redoButton(page).click()
    await expect(handles(page)).toHaveCount(3)
  })

  test('a new edit empties Redo, and Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y work off a field', async ({ page }) => {
    watch(page, 'a designer using the keyboard shortcuts')
    await openGradient(page, { use: 'hero' })
    const start = await look(page)
    await selectStop(page, 1)
    await hexField(page).fill('#2F6BFF')
    const edited = await look(page)
    expect(edited[0].hex).toBe('#2F6BFF')
    await hexField(page).evaluate((el) => el.blur())
    await page.keyboard.press('Control+z')
    expect(await look(page), 'Ctrl+Z goes back').toEqual(start)
    await page.keyboard.press('Control+Shift+z')
    expect(await look(page), 'Ctrl+Shift+Z redoes').toEqual(edited)
    await page.keyboard.press('Control+z')
    await page.keyboard.press('Control+y')
    expect(await look(page), 'Ctrl+Y redoes').toEqual(edited)
    await page.keyboard.press('Control+z')
    await expect(redoButton(page)).toBeEnabled()
    await hexField(page).fill('#00FF88')
    await expect(redoButton(page), 'a new edit empties Redo').toBeDisabled()
  })

  test("Ctrl+Z inside the hex field is the field's own undo, not the tool's", async ({ page }) => {
    watch(page, 'a designer typing in the hex field')
    await openGradient(page, { use: 'hero' })
    await hexField(page).fill('#2F6BFF')
    await expect(handles(page).first()).toHaveAttribute('aria-label', /#2F6BFF/)
    await hexField(page).click()
    await page.keyboard.press('Control+z')
    // The browser's own undo may put the field's text back, and the field then commits
    // it as a new edit; the tool's Undo was not used, so nothing waits to be redone.
    await expect(redoButton(page), "the tool's Undo did not run").toBeDisabled()
    await page.keyboard.press('Escape')
    await undoButton(page).click()
    await expect(redoButton(page), 'the tool keeps its own history').toBeEnabled()
  })

  test('ten edits then ten Undos return to the start, and an eleventh has nowhere to go', async ({ page }) => {
    watch(page, 'a designer stepping back through ten edits')
    await openGradient(page, { use: 'hero' })
    const start = await look(page)
    const colours = ['#112233', '#223344', '#334455', '#445566', '#556677', '#667788', '#778899', '#8899AA', '#99AABB', '#AABBCC']
    // Stops take turns, because two edits to one stop in a row are one step.
    for (const [i, c] of colours.entries()) {
      await selectStop(page, (i % 2) + 1)
      await hexField(page).fill(c)
      await expect(handles(page).nth(i % 2)).toHaveAttribute('aria-label', new RegExp(c))
    }
    for (let i = 0; i < 10; i++) await undoButton(page).click()
    expect(await look(page)).toEqual(start)
    await expect(undoButton(page)).toBeDisabled()
  })
})

for (const width of [390, 768]) {
  test.describe(`under a finger at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 1024 }, hasTouch: true, isMobile: true })

    test('the pointer is coarse, and the controls a finger reaches are at least 44px', async ({ page }) => {
      watch(page, `someone using the gradient tool on a ${width}px touch screen`)
      await openGradient(page, { use: 'hero' })
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'a touch context').toBe(true)
      await showTab(page, 'Colours')
      // [label, locator, whether the width counts too]
      const targets = [
        ['Random', randomButton(page), false],
        ['More', moreButton(page), true],
        ['Save or share', saveButton(page), false],
        ['Hex colour', hexField(page), false],
        ['Lock this colour', page.getByRole('button', { name: /^(Lock|Unlock) this colour$/ }), false],
        ['Tints', page.getByRole('button', { name: /^Tints/ }), false],
        ...(await handles(page).all()).map((h, i) => [`stop handle ${i + 1}`, h, true]),
      ]
      if (isPhone(page)) {
        targets.push(['Back to the uses', page.getByRole('button', { name: 'Back to the uses' }), true])
        for (const tab of ['Colours', 'Shape', 'Export']) targets.push([`${tab} tab`, page.getByRole('tab', { name: tab, exact: true }), false])
      }
      const small = []
      for (const [label, loc, square] of targets) {
        const b = await loc.boundingBox()
        if (!b) small.push(`${label}: not drawn`)
        else if (b.height < 43.5 || (square && b.width < 43.5)) small.push(`${label}: ${Math.round(b.width)}x${Math.round(b.height)}`)
      }
      expect(small, `targets under 44px at ${width}`).toEqual([])
    })

    test('the rail and the handles have touch-action: none, so a drag does not scroll the page', async ({ page }) => {
      watch(page, 'someone dragging a stop with a finger')
      await openGradient(page, { use: 'hero' })
      const actions = await page.evaluate(() => ({
        rail: getComputedStyle(document.querySelector('.gu-rail')).touchAction,
        handles: [...document.querySelectorAll('.gu-rail .gu-h')].map((el) => getComputedStyle(el).touchAction),
      }))
      expect(actions.rail).toBe('none')
      expect(actions.handles.length).toBeGreaterThanOrEqual(2)
      for (const a of actions.handles) expect(a).toBe('none')
    })

    test('no sideways scroll, from 320 to the screen width', async ({ page }) => {
      watch(page, 'someone on a narrow phone')
      await openGradient(page, { use: 'hero' })
      for (const w of [320, 360, width]) {
        await page.setViewportSize({ width: w, height: 844 })
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `${w}px: the page is wider than the screen` }).toBeLessThanOrEqual(0)
      }
    })

    test('a finger drag of a handle moves the stop without scrolling, and one Undo puts it back', async ({ page }) => {
      watch(page, 'someone undoing a drag with a finger')
      await openGradient(page, { use: 'hero' })
      const start = await look(page)
      const box = await rail(page).locator('[aria-label^="Stop 2 of "]').boundingBox()
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      const cdp = await page.context().newCDPSession(page)
      const touch = (type, px) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] })
      await touch('touchStart', x)
      for (let i = 1; i <= 5; i++) await touch('touchMove', x - i * 16)
      await touch('touchEnd', x)
      const moved = await look(page)
      expect(moved[1].p, 'a finger drag moved the second stop left').toBeLessThan(start[1].p)
      expect(await page.evaluate(() => window.scrollY), 'the page did not scroll with the drag').toBe(0)
      await step(page, 'Undo')
      expect(await look(page), 'one Undo puts the stop back').toEqual(start)
      await step(page, 'Redo')
      expect(await look(page), 'Redo moves it again').toEqual(moved)
    })
  })
}
