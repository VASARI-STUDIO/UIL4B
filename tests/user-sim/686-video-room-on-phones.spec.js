// FILE CONVERTER, VIDEO TAB ON A PHONE: THE CLIP BEING EDITED SHOWS WHOLE.
//
// When a clip loads, the preview comes up under the toolbar, and the picture is
// no taller than the room left above the pinned tool strip and Convert bar.
//
// MUTATIONS (each makes a test below go red):
//   - FileConverter.jsx, onFiles: delete `armClipReveal()`
//     -> "shows whole" goes red for both clips (the page never moves).
//   - file-converter.css: delete the `.fc .fc-bench--rail .fc-vstage` rules in
//     the 767px blocks -> "shows whole" goes red for the tall clip.
//   - shared.js, useClipReveal: drop the OWN_MOVES listeners
//     -> "stays put" goes red.
//   - shared.js, useClipReveal: delete the `matchMedia('(max-width: 767px)')` line
//     in `arm` -> "a wide screen does not move" goes red.
//   - file-converter.css: drop the 130px floor on `.fc-vstage`
//     -> "wide enough for Play" goes red.
//   - file-converter.css: drop `(min-height: 480px)` from the first 767px block
//     -> "on its side" goes red.
//   - file-converter.css: delete the `.fc .fc-bench--rail .fc-stage-canvas` rules
//     in the 767px blocks -> "After view of a tall clip" goes red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PERSONA = 'someone editing a clip on their phone'

/** Record a short webm of the given shape in the page. */
async function makeClip(page, width, height) {
  const bytes = await page.evaluate(async ([w, h]) => {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
    const c = canvas.getContext('2d')
    const rec = new MediaRecorder(canvas.captureStream(10)); const chunks = []
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    const stopped = new Promise((r) => { rec.onstop = r })
    rec.start()
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1c40f2' : '#f24040'; c.fillRect(0, 0, w, h); await new Promise((r) => setTimeout(r, 100)) }
    rec.stop(); await stopped
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()))
  }, [width, height])
  return { name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) }
}

async function openVideoTab(page) {
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
}

/** How far the picture pokes out of the room between the toolbar and the tool strip. */
const hidden = (page) => page.evaluate(() => {
  const v = document.querySelector('.fc-vstage').getBoundingClientRect()
  const top = document.querySelector('[data-tool-toolbar]').getBoundingClientRect().bottom
  const bottom = document.querySelector('.fc-rail--bar').getBoundingClientRect().top
  return Math.max(0, Math.round(top - v.top), Math.round(v.bottom - bottom))
})

test.describe('File converter: video room on a phone', () => {
  for (const [width, height] of [[390, 664], [390, 600], [360, 640]]) {
    for (const [shape, w, h] of [['wide', 640, 360], ['tall', 360, 640]]) {
      test(`a ${shape} clip shows whole as soon as it loads at ${width}x${height}`, async ({ page }) => {
        watch(page, PERSONA)
        await page.setViewportSize({ width, height })
        await openVideoTab(page)
        await page.locator('input[type="file"][accept*="video"]').setInputFiles(await makeClip(page, w, h))
        await expect.poll(() => hidden(page), { message: 'part of the picture is covered' }).toBeLessThanOrEqual(1)
      })
    }
  }

  test('a tall clip stays wide enough for Play on a short phone', async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width: 390, height: 600 })
    await openVideoTab(page)
    await page.locator('input[type="file"][accept*="video"]').setInputFiles(await makeClip(page, 360, 640))
    // Browsers drop the Play button from video controls narrower than about 128px.
    await expect.poll(() => page.locator('.fc-vstage').evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(129)
  })

  for (const [width, height] of [[390, 664], [390, 600], [360, 640]]) {
    test(`the After view of a tall clip shows whole at ${width}x${height}`, async ({ page }) => {
      watch(page, PERSONA)
      await page.setViewportSize({ width, height })
      await openVideoTab(page)
      await page.locator('input[type="file"][accept*="video"]').setInputFiles(await makeClip(page, 360, 640))
      await expect.poll(() => hidden(page)).toBeLessThanOrEqual(1)
      const after = page.locator('.fc-seg--view').getByText('After', { exact: true })
      // Not click(): that scrolls the page to the switch first, which a tap doesn't.
      await after.dispatchEvent('click')
      const canvas = page.locator('.fc-stage-canvas')
      await expect(canvas).toBeVisible()
      await expect.poll(() => canvas.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const top = document.querySelector('[data-tool-toolbar]').getBoundingClientRect().bottom
        const bottom = document.querySelector('.fc-rail--bar').getBoundingClientRect().top
        return Math.max(0, Math.round(top - r.top), Math.round(r.bottom - bottom))
      }), { message: 'part of the After picture is covered' }).toBeLessThanOrEqual(1)
    })
  }

  test('a phone on its side keeps the picture big enough to crop', async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width: 664, height: 390 })
    await openVideoTab(page)
    await page.locator('input[type="file"][accept*="video"]').setInputFiles(await makeClip(page, 360, 640))
    // Two 44px crop handles side by side need more than 88px.
    await expect.poll(() => page.locator('.fc-vstage').evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(180)
  })

  test('the page stays put when the person moved before the clip loaded', async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width: 390, height: 664 })
    await openVideoTab(page)
    const clip = await makeClip(page, 640, 360)
    // A key press lands between the pick and the clip's metadata.
    await page.evaluate(() => {
      document.addEventListener('change', () => queueMicrotask(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))), { once: true })
    })
    await page.locator('input[type="file"][accept*="video"]').setInputFiles(clip)
    await expect(page.locator('.fc-vstage')).toBeVisible()
    await page.waitForTimeout(1500)
    expect(await page.evaluate(() => Math.round(window.scrollY)), 'the page moved by itself').toBe(0)
  })

  test('a wide screen does not move when a clip loads', async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width: 768, height: 900 })
    await openVideoTab(page)
    await page.locator('input[type="file"][accept*="video"]').setInputFiles(await makeClip(page, 640, 360))
    await expect(page.locator('.fc-vstage')).toBeVisible()
    await page.waitForTimeout(1500)
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(0)
  })
})
