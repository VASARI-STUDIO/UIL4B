// FILE CONVERTER, VIDEO TAB ON AN UPRIGHT PHONE: THE PICTURE STAYS IN VIEW WHILE IT IS EDITED.
//
// Picking a tool brings its controls up from below. The picture used to scroll away as they came.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { clip } from './converter-phone-helpers.js'

async function load(page, width, height, size) {
  await page.setViewportSize({ width, height })
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await page.locator('input[type="file"][accept*="video"]').setInputFiles(await clip(page, ...(size ?? [])))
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

for (const [shape, w, h] of [['wide', 160, 90], ['tall', 180, 320]]) {
  test(`a finger on the middle of the crop box moves it, on a small ${shape} picture`, async ({ page }) => {
    await load(page, 320, 568, [w, h])
    await openGroup(page, 'Crop')
    await page.getByRole('radio', { name: 'Custom' }).click()
    const box = page.locator('.fc-crop-box')
    await expect(box).toBeVisible()
    await still(page)
    expect(await page.locator(HOLD).getAttribute('data-small'), 'the picture is not small here').toBe('')
    const read = async () => { const out = []; for (const n of ['x', 'y', 'w', 'h']) out.push(Number(await page.locator(`#fc-vid-box-${n}`).inputValue())); return out }
    const was = await read()
    const b = await box.boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 6, { steps: 4 })
    await page.mouse.up()
    const now = await read()
    expect(now[1], 'it did not move').toBeLessThan(was[1])
    expect(now.slice(2), 'it changed size').toEqual(was.slice(2))
  })

  test(`the small ${shape} picture is clear to see and has a Play button that works`, async ({ page }) => {
    await load(page, 390, 600, [w, h])
    const video = page.locator('.fc-vstage video')
    for (const name of ['Time', 'Clip']) {
      await openGroup(page, name)
      await expect.poll(() => look(page, name.toLowerCase()), { message: name }).toBe('ok')
      expect(await video.evaluate((v) => v.controls)).toBe(false)
    }
    await video.evaluate((v) => { v.loop = true })
    await page.getByRole('button', { name: 'Play the clip' }).click()
    await expect.poll(() => video.evaluate((v) => v.paused)).toBe(false)
    await page.getByRole('button', { name: 'Pause the clip' }).click()
    await expect.poll(() => video.evaluate((v) => v.paused)).toBe(true)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect.poll(() => video.evaluate((v) => v.controls)).toBe(true)
    await expect(page.locator('.fc-hold-play')).toBeHidden()
  })
}

for (const [w, h] of [[390, 664], [390, 600], [320, 568]]) {
  test(`a tall picture's crop corners are 44px to touch at ${w}x${h}`, async ({ page }) => {
    await load(page, w, h, [180, 320])
    await openGroup(page, 'Crop')
    await page.getByRole('radio', { name: 'Custom' }).click()
    await expect(page.locator('.fc-crop-box')).toBeVisible()
    await still(page)
    expect(await page.locator(HOLD).getAttribute('data-small'), 'the picture is not small here').toBe('')
    // Every edge and the middle of each corner's area must answer a finger.
    const corners = await page.evaluate(() => ['nw', 'ne', 'sw', 'se'].map((c) => {
      const dot = document.querySelector(`.fc-crop-dot--${c}`)
      const r = dot.getBoundingClientRect()
      const spots = [[.5, .5], [.03, .5], [.97, .5], [.5, .03], [.5, .97]]
      return [c, Math.round(r.width), Math.round(r.height), spots.every(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y) === dot)]
    }))
    expect(corners).toEqual(['nw', 'ne', 'sw', 'se'].map((c) => [c, 44, 44, true]))
    // From the outer edge of a corner, well off the picture, a finger still resizes.
    const wide = page.locator('#fc-vid-box-w')
    const was = Number(await wide.inputValue())
    const r = await page.locator('.fc-crop-dot--se').boundingBox()
    await page.mouse.move(r.x + r.width - 3, r.y + r.height / 2)
    await page.mouse.down()
    await page.mouse.move(r.x + r.width - 13, r.y + r.height / 2, { steps: 4 })
    await page.mouse.up()
    expect(Number(await wide.inputValue()), 'the corner did not resize the box').toBeLessThan(was)
  })
}

test('a computer keeps the picture where it was', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await page.locator('input[type="file"][accept*="video"]').setInputFiles(await clip(page))
  await openGroup(page, 'Size')
  await expect(page.locator(HOLD).first()).not.toHaveAttribute('data-pin')
})
