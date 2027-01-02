// The crop corners reach over the clip, so a finger there can mean two things. A tap plays or pauses
// the clip, even with a few pixels of wobble; only a drag crops.
//
// MUTATION: take `onTap` off CropBox, or its SLOP, and the taps fail.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { clip } from './converter-phone-helpers.js'

test.use({ hasTouch: true, isMobile: true })

const BOX = ['x', 'y', 'w', 'h']
const readBox = async (page) => { const out = []; for (const n of BOX) out.push(Number(await page.locator(`#fc-vid-box-${n}`).inputValue())); return out }
const paused = (page) => page.locator('.fc-vstage video').evaluate((v) => v.paused)

async function load(page, width, height, size) {
  watch(page, `someone cropping a clip by finger at ${width}x${height}`)
  await page.setViewportSize({ width, height })
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await page.locator('input[type="file"][accept*="video"]').setInputFiles(await clip(page, ...size))
  await expect(page.locator('.fc-rail')).toBeVisible()
  const group = page.getByRole('tab', { name: /^Crop/ })
  if (await group.count()) await group.click()
  await page.getByRole('radio', { name: 'Custom' }).click()
  await expect(page.locator('.fc-crop-box')).toBeVisible()
  await page.locator('.fc-vstage video').evaluate((v) => { v.loop = true })
}

// Scrolls until the corner is clear of the bars, and waits for the page to stand still.
async function show(page, corner) {
  // Opening the tool scrolls the page down by itself, and on a slow phone that can still be going.
  await expect.poll(() => page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    return document.querySelectorAll('.fc-hold[data-small]').length
  })).toBe(0)
  let last = null
  await expect.poll(async () => {
    const now = await page.evaluate((c) => {
      const dot = document.querySelector(`.fc-crop-dot--${c}`)
      const bar = document.querySelector('.fc-rail--bar')?.getBoundingClientRect()
      const foot = bar?.width > window.innerWidth * 0.8 ? bar.top - 10 : window.innerHeight / 2 + 22
      window.scrollBy({ top: dot.getBoundingClientRect().bottom - foot, behavior: 'instant' })
      const b = dot.getBoundingClientRect()
      return [b.left, b.top, b.width, b.height].map(Math.round).join()
    }, corner)
    const same = now === last
    last = now
    return same
  }).toBe(true)
}

// Taps and drags one corner, on a spot that lies over the clip.
async function tapThenDrag(page, corner) {
  const spot = await page.evaluate((c) => {
    const dot = document.querySelector(`.fc-crop-dot--${c}`)
    const d = dot.getBoundingClientRect()
    const v = document.querySelector('.fc-vstage').getBoundingClientRect()
    for (let y = Math.max(d.top, v.top) + 6; y < Math.min(d.bottom, v.bottom); y += 3) {
      for (let x = Math.max(d.left, v.left) + 6; x < Math.min(d.right, v.right); x += 3) if (document.elementFromPoint(x, y) === dot) return [x, y]
    }
    return null
  }, corner)
  expect(spot, `${corner} is on the clip`).not.toBeNull()
  const box = await readBox(page)

  await finger(page, spot, [])
  await expect.poll(() => paused(page), `${corner}: a quick tap plays`).toBe(false)
  await finger(page, spot, [[2, 1], [4, 3], [3, 4]], 400)
  await expect.poll(() => paused(page), `${corner}: a slow, wobbly tap pauses`).toBe(true)
  expect(await readBox(page), `${corner}: a tap leaves the crop alone`).toEqual(box)

  const way = corner === 'nw' ? 1 : -1
  await finger(page, spot, Array.from({ length: 8 }, (_, i) => [way * (i + 1) * 2, way * (i + 1) * 2]))
  const now = await readBox(page)
  expect(now[2], `${corner}: a drag makes the box narrower`).toBeLessThan(box[2])
  expect(now[3], `${corner}: a drag makes the box shorter`).toBeLessThan(box[3])
  expect(await paused(page), `${corner}: a drag does not play`).toBe(true)
}

// One finger: down, along the path, a wait, up.
async function finger(page, from, path, hold = 0) {
  const phone = await page.context().newCDPSession(page)
  const send = (type, at) => phone.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1], id: 1 }] : [] })
  await send('touchStart', from)
  for (const [dx, dy] of path) await send('touchMove', [from[0] + dx, from[1] + dy])
  if (hold) await page.waitForTimeout(hold)
  await send('touchEnd')
  await phone.detach()
}

for (const [width, height] of [[320, 568], [390, 664], [664, 390]]) {
  for (const [shape, size] of [['tall', [180, 320]], ['square', [240, 240]], ['wide', [320, 180]]]) {
    const small = page => page.locator('.fc-hold[data-small]').count()

    test(`${width}x${height}, a ${shape} clip: a tap on a corner plays, a drag crops`, async ({ page }) => {
      await load(page, width, height, size)
      for (const corner of ['nw', 'se']) {
        await show(page, corner)
        expect(await small(page), 'the picture is at its full size').toBe(0)
        await tapThenDrag(page, corner)
      }
    })

    // Upright, opening a tool brings the controls up and pins the picture small above them.
    if (width < height) test(`${width}x${height}, a ${shape} clip pinned small: a tap on a corner plays, a drag crops`, async ({ page }) => {
      await load(page, width, height, size)
      await expect.poll(() => small(page), 'the picture is pinned small').toBe(1)
      for (const corner of ['nw', 'se']) await tapThenDrag(page, corner)
    })
  }
}

test('two fingers on two corners do not play the clip', async ({ page }) => {
  await load(page, 390, 664, [320, 180])
  await expect.poll(() => page.locator('.fc-hold[data-small]').count()).toBe(1)
  const at = async (c) => { const b = await page.locator(`.fc-crop-dot--${c}`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
  const [a, b] = [{ ...await at('nw'), id: 1 }, { ...await at('se'), id: 2 }]
  await page.locator('.fc-vstage video').evaluate((v) => { window.__plays = 0; v.addEventListener('play', () => { window.__plays += 1 }) })
  const phone = await page.context().newCDPSession(page)
  const send = (type, touchPoints) => phone.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [a])
  await send('touchStart', [a, b])
  await send('touchEnd', [a])
  await send('touchEnd', [])
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.__plays)).toBe(0)
})

test.describe('with a mouse', () => {
  test.use({ hasTouch: false, isMobile: false })
  test('a click on a corner plays, and a drag of a few pixels crops', async ({ page }) => {
    await load(page, 1440, 900, [320, 180])
    const dot = page.locator('.fc-crop-dot--nw')
    await dot.scrollIntoViewIfNeeded()
    const box = await readBox(page)
    await dot.click()
    await expect.poll(() => paused(page)).toBe(false)
    await dot.click()
    await expect.poll(() => paused(page)).toBe(true)
    expect(await readBox(page)).toEqual(box)
    const b = await dot.boundingBox()
    await page.mouse.move(b.x + 20, b.y + 20)
    await page.mouse.down()
    await page.mouse.move(b.x + 26, b.y + 26, { steps: 6 })
    await page.mouse.up()
    expect((await readBox(page))[2]).toBeLessThan(box[2])
    expect(await paused(page)).toBe(true)
  })
})
