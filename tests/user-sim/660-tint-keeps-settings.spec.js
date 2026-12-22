// /create/tint keeps the colour and its settings when the page is reloaded or left and returned to.
// Seen to fail: without the working record both cases return to the blue the page opens on, 11 steps, Even.
import { test, expect } from './base.js'
import { go, watch, signIn, openTintControls } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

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

const OWN = '#8A2B0E'
/** Signed in with a project whose palette and saved ramp are open. Seeded once, so a reload keeps what the app wrote. */
async function openProject(page, scale) {
  const design = { ...DEFAULT_DESIGN, palette: { base: OWN, harmony: 'auto', colors: [OWN] }, tints: { ...DEFAULT_DESIGN.tints, scale, from: OWN } }
  await signIn(page, { projects: [{ id: 'p1', name: 'Kept', design, createdAt: '2026-09-01T09:00:00.000Z', updatedAt: '2026-09-01T09:00:00.000Z' }] })
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('tint-seeded')) return
    sessionStorage.setItem('tint-seeded', '1')
    localStorage.setItem('vs-current-design', d)
  }, JSON.stringify({ ...design, source: { projectId: 'p1' } }))
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/tint')
  await expect(page.getByRole('button', { name: 'Account and settings' })).toBeVisible()
  await openTintControls(page)
}
const kept = (page) => page.evaluate(() => sessionStorage.getItem('vs-tint-working'))
const plain = tintRampForHex(OWN, 11, 0).map((s) => s.hex.toLowerCase())

// Seen to fail: without the cleared-record check the tool writes the last person's colours straight back.
test('signing out with a project open leaves none of its colours in the tab', async ({ page }) => {
  watch(page, 'a designer signing out on a shared computer')
  await openProject(page, plain)
  await page.getByRole('button', { name: '9 steps' }).locator('visible=true').first().click()
  await expect.poll(() => kept(page)).toContain(OWN)
  await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signOutNow())
  await expect.poll(() => kept(page)).toBeNull()
  // Long enough for the project to close and the tool to draw again.
  await page.waitForTimeout(1000)
  expect(await kept(page)).toBeNull()
})

// Seen to fail: without the saved ramp in the record the reload redraws the first colour from the sliders, which the saved ramp never used.
test('a ramp saved with Lightness moved stays as saved after a second colour and a reload', async ({ page }) => {
  watch(page, 'a designer adding a colour beside a saved ramp')
  const saved = tintRampForHex(OWN, 11, 0, { lightness: -20 }).map((s) => s.hex.toUpperCase())
  await openProject(page, saved.map((h) => h.toLowerCase()))
  expect(await ramp(page)).toEqual(saved)
  await page.getByRole('button', { name: 'Add a colour' }).locator('visible=true').first().click()
  await expect.poll(async () => JSON.parse(await kept(page))?.sources.length).toBe(2)
  await page.waitForTimeout(700)
  await page.reload()
  // The tool opens on the colour last worked on.
  await expect(page.locator('.tt-cell').first()).toBeVisible()
  await page.getByRole('radio', { name: 'Show scale 1' }).locator('visible=true').first().click()
  await expect.poll(() => ramp(page)).toEqual(saved)
})
