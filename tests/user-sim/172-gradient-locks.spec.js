// /create/gradient: what a person keeps when they press Random. A stop's Lock keeps its
// colour and its place across every roll, and Keep shape (in Shape, and in Random
// settings) keeps the type, angle and centre. A lock never blocks a hand edit, and the
// lock is still on after a reload.
//
// Retired with the old page: locks for a stop's position, the type, the angle and the
// interpolation (this page locks a stop's colour and has one Keep shape switch), the
// "every colour is locked" Random line, the lock mark drawn on the rail, and the filter
// overrule notes. Keep shape is the page's one way to hold the shape, tested below.
//
// MUTATIONS (each turns the tests named red):
//   gradientRandom.js rollRandomState: `locked` made `[]`           -> "Random keeps a locked colour and its place ..."
//   useGradientState.js toggleLock: return `st` unchanged          -> "the Lock button flips ..."
//   gradientRandom.js rollRandomState: `if (!state.keep)` -> `if (true)` -> "Keep shape holds the angle ..."
//   gradientUseModel.js toSavedGradient: lockColour: false          -> "a lock is still on after a reload"
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { controls, handles, hexField, isPhone, openGradient, rail, randomButton, showTab, stopHexes } from './gradient-controls.js'

const lockButton = (page) => controls(page).getByRole('button', { name: /^(Lock|Unlock) this colour$/ })
const keepShape = (page) => controls(page).getByRole('button', { name: 'Keep shape', exact: true })
const angleField = (page) => controls(page).getByRole('spinbutton', { name: 'Angle in degrees' })
const ROLLS = 10

/** Select stop `n` (1-based, by position) on the rail. */
async function selectStop(page, n) {
  await rail(page).locator(`[aria-label^="Stop ${n} of "]`).focus()
}

for (const screen of [{ w: 1440, h: 900, touch: false }, { w: 768, h: 1024, touch: false }, { w: 390, h: 844, touch: true }]) {
  test.describe(`locks at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('the Lock button flips for the selected stop and says what it keeps', async ({ page }) => {
      watch(page, 'someone locking a colour')
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      const lock = lockButton(page)
      await expect(lock).toHaveText('Lock')
      await expect(lock).toHaveAttribute('aria-pressed', 'false')
      await expect(lock).toHaveAccessibleName('Lock this colour')
      await lock.click()
      await expect(lockButton(page)).toHaveAccessibleName('Unlock this colour')
      await expect(lockButton(page)).toHaveAttribute('aria-pressed', 'true')
      await expect(lockButton(page)).toHaveText('Locked')
      // Stop 2 is its own colour with its own lock, still open.
      await selectStop(page, 2)
      await expect(hexField(page)).toHaveValue('#3FA9A0')
      await expect(lockButton(page)).toHaveAttribute('aria-pressed', 'false')
      await selectStop(page, 1)
      await expect(lockButton(page)).toHaveAttribute('aria-pressed', 'true')
    })

    test('Random keeps a locked colour and its place across ten presses', async ({ page }) => {
      watch(page, 'someone rolling with one colour locked')
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await selectStop(page, 1)
      await lockButton(page).click()
      for (let i = 0; i < ROLLS; i++) {
        await randomButton(page).click()
        const now = await stopHexes(page)
        expect(now.some((s) => s.hex === '#1F4B8E' && s.p === 0), `roll ${i + 1}: ${JSON.stringify(now)}`).toBe(true)
      }
      // Something did change around it.
      const final = await stopHexes(page)
      expect(final.length).toBeGreaterThanOrEqual(2)
    })

    test('a lock never blocks a hand edit', async ({ page }) => {
      watch(page, 'someone editing a locked colour by hand')
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Colours')
      await lockButton(page).click()
      await hexField(page).fill('#C0392B')
      await expect(handles(page).first()).toHaveAttribute('aria-label', /#C0392B/)
      await expect(lockButton(page)).toHaveAttribute('aria-pressed', 'true')
    })

    test('without Keep shape, Random moves the angle', async ({ page }) => {
      watch(page, 'someone rolling with nothing kept')
      await openGradient(page, { use: 'hero', type: 'linear', angle: 135 })
      await showTab(page, 'Shape')
      await expect(keepShape(page)).toHaveAttribute('aria-pressed', 'false')
      // A roll may turn the hero radial, which has no angle field, and a radial roll often keeps
      // the type, so presses go on until two linear rolls have been read (at most 40).
      const seen = new Set()
      let linear = 0
      for (let i = 0; i < 40 && (linear < 2 || seen.size < 2); i++) {
        await randomButton(page).click()
        if (await angleField(page).count()) { linear++; seen.add(await angleField(page).inputValue()) }
      }
      expect(linear, 'POSITIVE CONTROL: a linear roll was read').toBeGreaterThan(1)
      expect(seen.size, `angles without Keep shape: ${[...seen]}`).toBeGreaterThan(1)
    })

    test('Keep shape holds the angle across ten presses', async ({ page }) => {
      watch(page, 'someone rolling with the shape kept')
      await openGradient(page, { use: 'hero', type: 'linear', angle: 135 })
      await showTab(page, 'Shape')
      await keepShape(page).click()
      await expect(keepShape(page)).toHaveAttribute('aria-pressed', 'true')
      for (let i = 0; i < ROLLS; i++) {
        await randomButton(page).click()
        await expect(angleField(page), `roll ${i + 1}`).toHaveValue('135')
      }
    })
  })
}

test.describe('locks at 1440, after a reload', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a lock is still on after a reload', async ({ page }) => {
    watch(page, 'someone coming back to a locked colour')
    await openGradient(page, { use: 'hero' })
    await lockButton(page).click()
    await expect(lockButton(page)).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(handles(page).first()).toBeVisible()
    await selectStop(page, 1)
    await expect(lockButton(page)).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('locks on a finger (390, touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the Lock button and Keep shape are 44px tall', async ({ page }) => {
    watch(page, 'someone locking with a thumb')
    await openGradient(page, { use: 'hero' })
    expect(isPhone(page)).toBe(true)
    await showTab(page, 'Colours')
    const lock = await lockButton(page).boundingBox()
    expect(lock.height, 'Lock button height').toBeGreaterThanOrEqual(44)
    await showTab(page, 'Shape')
    const keep = await keepShape(page).boundingBox()
    expect(keep.height, 'Keep shape height').toBeGreaterThanOrEqual(44)
  })
})
