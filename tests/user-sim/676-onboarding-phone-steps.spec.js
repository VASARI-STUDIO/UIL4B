// Onboarding on a short phone: every step's main button is on screen on arrival,
// Back and Forward move between steps, and the save step names the free limit.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'

const title = (page) => page.locator('[data-h1]')

async function open(page, height, plan = 'free') {
  await page.setViewportSize({ width: 390, height })
  await signIn(page, { onboarded: false, plan })
  await go(page, '/home')
  await go(page, '/onboarding')
  await expect(title(page)).toBeVisible()
}

async function mainButtonOnScreen(page, height, step) {
  await expect.poll(() => page.locator('[data-go]').evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2)
    return { bottom: Math.round(r.bottom), top: Math.round(r.top), tall: r.height >= 44, clear: el.contains(hit), scroll: window.scrollY }
  }), { message: `step ${step} at 390x${height}` }).toEqual(expect.objectContaining({ tall: true, clear: true, scroll: 0 }))
  const box = await page.locator('[data-go]').boundingBox()
  expect(box.y, `step ${step} top`).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height, `step ${step} bottom`).toBeLessThanOrEqual(height)
}

for (const height of [664, 600]) {
  test(`each step's main button is on screen on arrival at 390x${height}`, async ({ page }) => {
    watch(page, 'making a kit on a short phone')
    await open(page, height)
    await mainButtonOnScreen(page, height, 1)
    // Arriving from a scrolled first step still lands at the top of the next.
    await page.evaluate(() => window.scrollTo(0, 9999))
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Pick your fonts')
    await mainButtonOnScreen(page, height, 2)
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Name your kit')
    await page.locator('#onb-name').blur()
    await page.evaluate(() => window.scrollTo(0, 0))
    await mainButtonOnScreen(page, height, 3)
  })
}

test('Back and Forward move between steps and keep the answers', async ({ page }) => {
  watch(page, 'using the phone Back button mid-onboarding')
  await open(page, 664)
  await page.locator('#onb-hex').fill('#3A6EA5')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[role="radio"][data-pair]').nth(1).click()
  await page.locator('[data-go]').click()
  await page.locator('#onb-name').fill('Harbour kit')
  await page.goBack()
  await expect(title(page)).toHaveText('Pick your fonts')
  await expect(page.locator('[role="radio"][data-pair]').nth(1)).toHaveAttribute('aria-checked', 'true')
  await page.goBack()
  await expect(title(page)).toHaveText('Start with your brand colour')
  await expect(page.locator('#onb-hex')).toHaveValue('#3A6EA5')
  await page.goForward()
  await page.goForward()
  await expect(page.locator('#onb-name')).toHaveValue('Harbour kit')
  // The on-screen Back walks the same history.
  await page.locator('[data-back]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  // A reload starts again at step 1, and one Back from there leaves.
  await page.reload()
  await expect(title(page)).toHaveText('Start with your brand colour')
  await page.goBack()
  await expect(page).toHaveURL(/\/home$/)
})

test('after saving, one Back does not walk through the old steps', async ({ page }) => {
  await open(page, 664)
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your kit')
  await page.locator('[data-go]').click()
  await expect(page).toHaveURL(/\/create\/palette/)
  await page.goBack()
  await expect(page).not.toHaveURL(/onboarding|create\/palette/)
  await page.goBack()
  await expect(page).not.toHaveURL(/create\/palette/)
})

test('Back pressed before the tool has loaded does not leave the page on Saving', async ({ page }) => {
  await open(page, 664)
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Pick your fonts')
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your kit')
  await page.locator('[data-go]').evaluate((button) => {
    const push = window.history.pushState
    window.history.pushState = function pushState(...args) {
      push.apply(this, args)
      window.history.pushState = push
      window.history.back()
    }
    button.click()
  })
  await expect(page).toHaveURL(/\/projects$/)
  await expect(page.getByText('Saving your kit')).toHaveCount(0)
})

for (const plan of ['free', 'pro']) {
  test(`the save step ${plan === 'free' ? 'names the free project limit' : 'says nothing about a limit to Pro'}`, async ({ page }) => {
    await open(page, 664, plan)
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Pick your fonts')
    await page.locator('[data-go]').click()
    await expect(title(page)).toHaveText('Name your kit')
    const line = page.getByText(`A free account keeps ${FREE_SAVE_LIMITS.projects} saved projects.`)
    await expect(line).toHaveCount(plan === 'free' ? 1 : 0)
  })
}

// Seen to fail: show `.ob-exp` on phones again in v3-onboarding.css, or draw the sample as one dot.
test('the sample says what it is, and the name field is on the top half of the last step', async ({ page }) => {
  watch(page, 'making a first kit on a phone')
  await open(page, 664)
  const sample = page.locator('[data-sw=uil4b]')
  await expect(sample).toHaveText('UI L4B')
  await expect(sample.locator('.ob-sw-strip i')).toHaveCount(5)
  await page.locator('[data-go]').click()
  await page.locator('[data-go]').click()
  await expect(title(page)).toHaveText('Name your kit')
  await expect.poll(async () => { const b = await page.locator('#onb-name').boundingBox(); return b.y + b.height }).toBeLessThanOrEqual(400)
})
