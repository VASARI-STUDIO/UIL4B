// /create/tint keeps the colour and its settings when the page is reloaded or left and returned to.
// Seen to fail: without the working record both cases return to the blue the page opens on, 11 steps, Even.
import { test, expect } from './base.js'
import { go, watch, openTintControls } from './helpers.js'

const ramp = (page) => page.locator('.tt-cell').evaluateAll((els) => els.map((el) => el.getAttribute('title').split(' · ')[1].toUpperCase()))

async function change(page) {
  await openTintControls(page)
  const field = page.locator('.tt input[type="text"]:visible').first()
  await field.fill('#7A1F3D')
  await field.press('Enter')
  await page.getByRole('button', { name: '9 steps' }).locator('visible=true').first().click()
  await page.getByRole('button', { name: 'High contrast' }).locator('visible=true').first().click()
  await page.getByRole('button', { name: 'Linear' }).locator('visible=true').first().click()
  await expect.poll(async () => (await ramp(page)).length).toBe(9)
  const now = await ramp(page)
  expect(now).toContain('#7A1F3D')
  return now
}

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`at ${width}x${height} a reload keeps the colour, steps, curve and spacing`, async ({ page }) => {
    watch(page, `a designer who reloads Tint at ${width}px`)
    await page.setViewportSize({ width, height })
    await go(page, '/create/tint')
    const before = await change(page)
    await page.reload()
    await expect.poll(() => ramp(page)).toEqual(before)
  })
}

test('leaving for another tool and pressing Back keeps them too', async ({ page }) => {
  watch(page, 'a designer who looks at another tool and comes back')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/tint')
  const before = await change(page)
  await go(page, '/create')
  await page.goBack()
  await expect.poll(() => ramp(page)).toEqual(before)
})

test('a new tab still opens on the page\'s own colour', async ({ page, context }) => {
  watch(page, 'a designer opening Tint again in a new tab')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/tint')
  await change(page)
  const next = await context.newPage()
  await go(next, '/create/tint')
  await expect.poll(async () => (await ramp(next)).length).toBe(11)
  expect(await ramp(next)).not.toContain('#7A1F3D')
})
