// FILE CONVERTER, VIDEO TAB ON AN UPRIGHT PHONE: THE PICTURE STAYS IN VIEW WHILE IT IS EDITED.
//
// Picking a tool brings its controls up from below. The picture used to scroll away as they came.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { clip } from './converter-phone-helpers.js'

async function load(page, width, height) {
  await page.setViewportSize({ width, height })
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await page.locator('input[type="file"][accept*="video"]').setInputFiles(await clip(page))
  await expect(page.locator('.fc-rail--bar')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'After' })).toBeVisible()
}

// Crop is open from the start, so each press is a real one.
const openGroup = async (page, name) => {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
  await still(page)
}
/** The page brings the controls up with a moving scroll; wait for it to stop. */
const still = (page) => page.evaluate(() => new Promise((done) => {
  let last = -1; let same = 0
  const step = () => {
    same = window.scrollY === last ? same + 1 : 0
    last = window.scrollY
    if (same > 15) done(); else requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}))

const HOLD = '.fc-hold:not([hidden])'
/** What is wrong with the screen, in words, or 'ok'. */
const look = (page, id) => page.evaluate(([sel, panelId]) => {
  const box = (el) => el.getBoundingClientRect()
  const pic = box(document.querySelector(sel).firstElementChild)
  const top = box(document.querySelector('[data-tool-toolbar]')).bottom
  const rail = box(document.querySelector('.fc-rail--bar')).top
  const panel = box(document.getElementById(`fc-vid-panel-${panelId}`))
  if (pic.top < top - 1 || pic.bottom > rail + 1) return `picture ${Math.round(pic.top)} to ${Math.round(pic.bottom)}, room ${Math.round(top)} to ${Math.round(rail)}`
  if (pic.height < 90) return `picture only ${Math.round(pic.height)} tall`
  if (panel.top < pic.bottom - 1) return 'the picture covers the top of the controls'
  const seen = Math.min(panel.bottom, rail) - panel.top
  if (seen < Math.min(88, panel.height)) return `only ${Math.round(seen)} of the controls shows`
  const at = document.elementFromPoint(pic.left + pic.width / 2, pic.top + 6)
  return document.querySelector(sel).contains(at) ? 'ok' : 'something covers the picture'
}, [HOLD, id])

for (const [width, height] of [[390, 664], [390, 600], [320, 568]]) {
  test.describe(`at ${width}x${height}`, () => {
    test.use({ hasTouch: true, isMobile: true })

    test('Clip, Crop, Time and Size each open with the picture above them', async ({ page }) => {
      watch(page, 'someone cropping a clip on their phone')
      await load(page, width, height)
      for (const name of ['Crop', 'Clip', 'Time', 'Size', 'Crop']) {
        await openGroup(page, name)
        await expect.poll(() => look(page, name.toLowerCase()), { message: name }).toBe('ok')
      }
    })

    test('the finished look stays above the controls too', async ({ page }) => {
      await load(page, width, height)
      await page.getByRole('radio', { name: 'After' }).click()
      await expect(page.locator('.fc-stage-canvas')).toBeVisible()
      await openGroup(page, 'Size')
      await expect.poll(() => look(page, 'size')).toBe('ok')
    })

    test('scrolling through a tool keeps the picture, and the top of the page gives its full size back', async ({ page }) => {
      await load(page, width, height)
      await page.evaluate(() => window.scrollTo(0, 0))
      const tall = () => page.locator(HOLD).evaluate((el) => Math.round(el.firstElementChild.getBoundingClientRect().height))
      const full = await tall()
      const page0 = await page.evaluate(() => document.documentElement.scrollHeight)
      await openGroup(page, 'Crop')
      await expect.poll(() => look(page, 'crop')).toBe('ok')
      await page.evaluate(() => window.scrollBy({ top: 120, behavior: 'instant' }))
      await expect.poll(() => page.evaluate((sel) => {
        const r = document.querySelector(sel).firstElementChild.getBoundingClientRect()
        return Math.round(r.top - document.querySelector('[data-tool-toolbar]').getBoundingClientRect().bottom)
      }, HOLD)).toBeGreaterThanOrEqual(-1)
      expect(await page.evaluate(() => document.documentElement.scrollHeight), 'the page changed length').toBe(page0)
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await expect.poll(tall).toBe(full)
    })
  })
}

test('the crop box still follows a finger on the small picture', async ({ page }) => {
  await load(page, 390, 664)
  await openGroup(page, 'Crop')
  await page.getByRole('radio', { name: 'Custom' }).click()
  const box = page.locator('.fc-crop-box')
  await expect(box).toBeVisible()
  await still(page)
  expect(await page.locator(HOLD).getAttribute('data-small'), 'the picture is not small here').toBe('')
  const [b, stage] = [await box.boundingBox(), await page.locator('.fc-vstage').boundingBox()]
  const left = page.getByLabel('Left (px)')
  const was = Number(await left.inputValue())
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2 - 12, b.y + b.height / 2, { steps: 4 })
  await page.mouse.up()
  // The clip is 160 wide, so a pixel on screen is 160 / the picture's width.
  const moved = was - Number(await left.inputValue())
  expect(Math.abs(moved - Math.min(was, 12 * 160 / stage.width))).toBeLessThanOrEqual(2)
})

test('the small picture is clear to crop, and Clip and Time keep Play', async ({ page }) => {
  await load(page, 390, 664)
  const play = () => page.locator('.fc-vstage video').evaluate((v) => v.controls)
  for (const [name, shown] of [['Crop', false], ['Time', true], ['Size', false], ['Clip', true]]) {
    await openGroup(page, name)
    await expect.poll(() => look(page, name.toLowerCase()), { message: name }).toBe('ok')
    await expect.poll(play, { message: name }).toBe(shown)
  }
  await openGroup(page, 'Crop')
  await expect.poll(play).toBe(false)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(play).toBe(true)
})

test('a computer keeps the picture where it was', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await page.locator('input[type="file"][accept*="video"]').setInputFiles(await clip(page))
  await openGroup(page, 'Size')
  await expect(page.locator(HOLD).first()).not.toHaveAttribute('data-pin')
})
