// The moving colour behind the homepage demo (src/components/home/HeroMesh.jsx) gives way: it stops off
// screen, rests with the demo's Pause, holds still with reduced motion or on a slow graphics card, and is not on phones at all.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

/**
 * Counts what the shader draws. Reading a frame back is how the page times the card, so it costs nothing
 * here unless `slow` says how many ms: a test machine with no graphics card would count as a slow one.
 */
const countDraws = (page, slow = 0) => page.addInitScript((ms) => {
  window.__draws = 0
  const gl = WebGLRenderingContext.prototype
  const { drawArrays, readPixels } = gl
  gl.drawArrays = function draw(...a) { window.__draws += 1; return drawArrays.apply(this, a) }
  gl.readPixels = function read(...a) {
    if (!ms) return undefined
    const t = performance.now()
    while (performance.now() - t < ms);
    return readPixels.apply(this, a)
  }
}, slow)
const drawsIn = async (page, ms) => {
  const from = await page.evaluate(() => window.__draws)
  await page.waitForTimeout(ms)
  return await page.evaluate(() => window.__draws) - from
}
const mesh = (page) => page.locator('.hh-mesh')

test('the colour rests while it is off screen', async ({ page }) => {
  watch(page, 'a visitor reading past the opening')
  await countDraws(page)
  await go(page, '/')
  await expect(mesh(page)).toHaveAttribute('data-drawn', 'true')
  await page.evaluate(() => window.scrollTo(0, 3000))
  // Mutation: leave `near` out of run() in HeroMesh.jsx.
  await expect.poll(() => drawsIn(page, 500)).toBe(0)
})

test("the demo's Pause rests the colour too, and Play sets it off again", async ({ page }) => {
  watch(page, 'a visitor who wants the opening to hold still')
  await countDraws(page)
  await go(page, '/')
  await expect(mesh(page)).toHaveAttribute('data-drawn', 'true')
  await page.getByRole('button', { name: 'Pause the animation' }).click()
  // Mutation: leave `paused` out of HeroMesh.jsx.
  await expect.poll(() => drawsIn(page, 500)).toBe(0)
  // A resize swaps in another demo. Mutation: start every demo playing in useLoop.js.
  await page.setViewportSize({ width: 800, height: 1000 })
  await expect(page.locator('.hh-loop[data-size="tablet"]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Play the animation' })).toBeVisible()
  await expect.poll(() => drawsIn(page, 500)).toBe(0)
  await page.getByRole('button', { name: 'Play the animation' }).click()
  await expect.poll(() => drawsIn(page, 500)).toBeGreaterThan(0)
})

test('the colour waits for the demo, over the plain glow', async ({ page }) => {
  watch(page, 'a visitor on a slow line')
  let release
  const held = new Promise((r) => { release = r })
  await page.route(/Loop(Large|Standard|Tablet)-[^/]+\.js/, async (route) => { await held; await route.continue() })
  await go(page, '/')
  await expect(mesh(page)).toHaveCount(1)
  await page.waitForTimeout(800)
  // Mutation: take `ready` out of data-drawn in HeroMesh.jsx.
  await expect(mesh(page)).not.toHaveAttribute('data-drawn', 'true')
  await expect(page.locator('.hh-glow > span')).toBeVisible()
  release()
  await expect(mesh(page)).toHaveAttribute('data-drawn', 'true')
})

test('with reduced motion it is one still picture', async ({ page }) => {
  watch(page, 'a visitor who has asked for less motion')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await countDraws(page)
  await go(page, '/')
  await expect(mesh(page)).toHaveAttribute('data-drawn', 'true')
  expect(await drawsIn(page, 1000)).toBe(0)
})

test('on a slow graphics card it stops after a few frames and stays as a picture', async ({ page }) => {
  watch(page, 'a visitor on an old computer')
  await countDraws(page, 20)
  await go(page, '/')
  await expect(mesh(page)).toHaveAttribute('data-drawn', 'true')
  // Mutation: drop the count of slow frames.
  await expect.poll(() => drawsIn(page, 500)).toBe(0)
})

test('a phone has no canvas and draws nothing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  watch(page, 'a visitor on a phone')
  await countDraws(page)
  await go(page, '/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(mesh(page)).toHaveCount(0)
  expect(await page.evaluate(() => window.__draws)).toBe(0)
})
