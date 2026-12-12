// /create/gradient: the scene and the page do not change height while a person works.
// At 1440, 768 and 390 the stage (.gu-stagebox) and the page's scroll height stay the same
// when they switch to another use of the same shape, switch the type, add a stop, or
// open Save or share.
//
// "Another use of the same shape": the scene's size comes from the use's picture ratio, so
// the pair is two uses that share one. Website hero and CSS only are both 16:9 on a screen;
// on a phone the App screen and the Wallpaper are both the tall phone frame.
//
// On a phone the controls sheet is part of the layout (the page pads for it: a peek of 120px
// closed, 48dvh open), so the type switch measures with the sheet already open; every other
// step measures with it closed.
//
// Retired with the old page: the code well, preset grid, tab-strip and gallery-note height
// checks, the Copy button's "Copied" width, the Pro lock note's height and the wheel and
// interpolation controls (none of them exist; the new page's one layout is checked here).
//
// MUTATIONS (each should turn the test named red; written from the code, not run here):
//   GradientUseFirst.jsx fitStage: `Math.min(room, byWidth)` -> `byWidth` for a use's ratio
//     -> "switching to another use of the same shape ..." (the stage follows the width, not the room)
//   Rail.jsx onDown: wrap the rail in a taller element when `state.stops.length > 2`
//     -> "adding a stop ..."
//   SaveShare.jsx: render the menu in the document flow (drop the `plb-float` wrapper)
//     -> "opening Save or share ..."
import { test, expect } from './base.js'
import { watch } from './helpers.js'
import { chooseUse, controls, handles, isPhone, openGradient, rail, saveButton, showTab } from './gradient-controls.js'

const SCREENS = [
  { w: 1440, h: 900, touch: false },
  { w: 768, h: 1024, touch: false },
  { w: 390, h: 844, touch: true },
]

/** The stage's height and the page's scroll height once two frames have drawn. */
async function shape(page) {
  return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const stage = document.querySelector('.gu-stagebox')
    const box = stage.getBoundingClientRect()
    // Below 1100px the controls stack under the stage and differ per use and type by
    // design, so the page may grow; the stage the person is looking at must not move.
    const wide = window.innerWidth >= 1100
    resolve({
      stage: Math.round(box.height * 100) / 100,
      top: Math.round((box.top + window.scrollY) * 100) / 100,
      ...(wide ? { page: document.documentElement.scrollHeight } : {}),
    })
  }))))
}

/** Take a baseline, do `step`, and expect the shape to settle back on it (0px of change). */
async function expectUnmoved(page, step, what) {
  const first = await shape(page)
  expect(first.stage, 'the stage has a height to hold').toBeGreaterThan(100)
  await step()
  await expect.poll(() => shape(page), { message: `${what}: stage or page moved from ${JSON.stringify(first)}` }).toEqual(first)
}

for (const screen of SCREENS) {
  test.describe(`the page keeps its height at ${screen.w}px${screen.touch ? ' (touch)' : ''}`, () => {
    test.use({
      viewport: { width: screen.w, height: screen.h },
      hasTouch: screen.touch,
      isMobile: screen.touch,
    })

    test('switching to another use of the same shape changes nothing (0px)', async ({ page }) => {
      watch(page, `designer switching uses at ${screen.w}px`)
      const [from, to] = screen.touch ? ['hero', 'post'] : ['hero', 'css']
      await openGradient(page, { use: from })
      await expectUnmoved(page, () => chooseUse(page, to), `${from} to ${to}`)
    })

    test('switching the type changes nothing (0px)', async ({ page }) => {
      watch(page, `designer switching the type at ${screen.w}px`)
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Shape')
      const radial = controls(page).getByRole('button', { name: 'Radial', exact: true })
      await expectUnmoved(page, async () => {
        await radial.click()
        await expect(radial).toHaveAttribute('aria-pressed', 'true')
      }, 'linear to radial')
      const linear = controls(page).getByRole('button', { name: 'Linear', exact: true })
      await expectUnmoved(page, async () => {
        await linear.click()
        await expect(linear).toHaveAttribute('aria-pressed', 'true')
      }, 'radial to linear')
    })

    test('adding a stop changes nothing (0px)', async ({ page }) => {
      watch(page, `designer adding a stop at ${screen.w}px`)
      await openGradient(page, { use: 'hero' })
      await expect(handles(page)).toHaveCount(2)
      await expectUnmoved(page, async () => {
        // Read the rail's place once the page has stopped moving (its entrance and the sheet's).
        await page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x.effect?.getComputedTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {}))))
        const box = await rail(page).boundingBox()
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        await expect(handles(page)).toHaveCount(3)
      }, 'a third stop')
    })

    test('opening Save or share changes nothing (0px)', async ({ page }) => {
      watch(page, `designer opening Save or share at ${screen.w}px`)
      await openGradient(page, { use: 'hero' })
      expect(isPhone(page)).toBe(screen.w < 768)
      await expectUnmoved(page, async () => {
        await saveButton(page).click()
        await expect(page.getByRole('dialog', { name: 'Save and share this gradient' })).toBeVisible()
      }, 'the Save menu open')
    })
  })
}
